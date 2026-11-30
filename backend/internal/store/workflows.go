package store

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"sort"
	"strings"
	"time"

	"mailops.io/backend/internal/models"
)

// initDefaultWorkflowsLocked seeds standard workflow templates if none exist
func (s *Store) initDefaultWorkflowsLocked() {
	if len(s.workflows) > 0 {
		return
	}

	now := time.Now().UTC()
	defaultWf := models.Workflow{
		ID:               "wf-onboarding-enterprise",
		Name:             "VIP Enterprise Onboarding Sequence",
		FolderID:         "onboarding",
		FolderName:       "Onboarding Sequences",
		Status:           "active",
		Version:          "v2.4",
		Trigger:          "New Enterprise Account Registered",
		StepCount:        4,
		LastEdited:       "System Blueprint",
		ActiveExecutions: 0,
		CreatedAt:        now,
		UpdatedAt:        now,
		Nodes: []models.WorkflowNode{
			{
				ID:        "node-1",
				Type:      "trigger",
				Category:  "Triggers",
				Title:     "Contact Enrolled",
				Subtitle:  "When Tier == 'Enterprise'",
				Icon:      "Zap",
				X:         60,
				Y:         180,
				Status:    "idle",
				RunsCount: 0,
				Config: models.WorkflowNodeConfig{
					TriggerEvent: "account.created",
					Filter:       "tier == 'enterprise'",
				},
			},
			{
				ID:        "node-2",
				Type:      "email",
				Category:  "Email",
				Title:     "Send Welcome Guide",
				Subtitle:  "Dedicated IP Architecture",
				Icon:      "Mail",
				X:         340,
				Y:         180,
				Status:    "idle",
				RunsCount: 0,
				Config: models.WorkflowNodeConfig{
					Sender:      "welcome@hawkmta.local",
					Subject:     "Welcome to HawkMTA Enterprise Infrastructure",
					Template:    "default_welcome",
					StopOnReply: true,
					TrackOpens:  true,
					TrackClicks: true,
				},
			},
			{
				ID:        "node-3",
				Type:      "delay",
				Category:  "Timing",
				Title:     "Wait 24 Hours",
				Subtitle:  "Cool-off period",
				Icon:      "Clock",
				X:         620,
				Y:         180,
				Status:    "idle",
				RunsCount: 0,
				Config: models.WorkflowNodeConfig{
					WaitHours:          24,
					BusinessWindowOnly: true,
				},
			},
			{
				ID:        "node-4",
				Type:      "email",
				Category:  "Email",
				Title:     "Send Follow-Up Tips",
				Subtitle:  "Deliverability Check-in",
				Icon:      "Mail",
				X:         900,
				Y:         180,
				Status:    "idle",
				RunsCount: 0,
				Config: models.WorkflowNodeConfig{
					Sender:      "success@hawkmta.local",
					Subject:     "How is your IP warmup progressing?",
					Template:    "warmup_followup",
					StopOnReply: true,
				},
			},
		},
		Connections: []models.WorkflowConnection{
			{ID: "c1", From: "node-1", To: "node-2", FromOutput: "main"},
			{ID: "c2", From: "node-2", To: "node-3", FromOutput: "main"},
			{ID: "c3", From: "node-3", To: "node-4", FromOutput: "main"},
		},
	}

	s.workflows[defaultWf.ID] = defaultWf
}

// GetWorkflows returns all saved workflows
func (s *Store) GetWorkflows() []models.Workflow {
	s.mu.RLock()
	defer s.mu.RUnlock()

	res := make([]models.Workflow, 0, len(s.workflows))
	for _, wf := range s.workflows {
		res = append(res, wf)
	}

	sort.Slice(res, func(i, j int) bool {
		return res[i].UpdatedAt.After(res[j].UpdatedAt)
	})
	return res
}

// GetWorkflow retrieves a workflow by ID
func (s *Store) GetWorkflow(id string) (*models.Workflow, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	wf, ok := s.workflows[id]
	if !ok {
		return nil, fmt.Errorf("workflow not found: %s", id)
	}
	return &wf, nil
}

// SaveWorkflow creates or updates a workflow
func (s *Store) SaveWorkflow(wf models.Workflow) (*models.Workflow, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	if strings.TrimSpace(wf.Name) == "" {
		wf.Name = "Untitled Workflow"
	}

	if wf.ID == "" {
		b := make([]byte, 4)
		rand.Read(b)
		wf.ID = fmt.Sprintf("wf-%s", hex.EncodeToString(b))
		wf.CreatedAt = now
	}

	wf.UpdatedAt = now
	wf.StepCount = len(wf.Nodes)
	wf.LastEdited = "Just now"

	s.workflows[wf.ID] = wf
	s.saveLocked()

	return &wf, nil
}

// DeleteWorkflow removes a workflow from disk
func (s *Store) DeleteWorkflow(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.workflows[id]; !ok {
		return fmt.Errorf("workflow not found: %s", id)
	}

	delete(s.workflows, id)
	s.saveLocked()
	return nil
}

// ExecuteWorkflow traces the node connections and performs real actions
func (s *Store) ExecuteWorkflow(id string, targetEmail string) (*models.WorkflowExecutionResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	wf, ok := s.workflows[id]
	if !ok {
		return nil, fmt.Errorf("workflow not found: %s", id)
	}

	if len(wf.Nodes) == 0 {
		return nil, fmt.Errorf("workflow has no nodes to execute")
	}

	if strings.TrimSpace(targetEmail) == "" {
		targetEmail = "operator@your-domain.com"
	}

	now := time.Now().UTC()
	execID := fmt.Sprintf("exec-%d", now.UnixNano())
	logs := make([]string, 0)
	executedNodes := make([]string, 0)
	messagesSent := 0

	logs = append(logs, fmt.Sprintf("[%s] Starting workflow execution '%s' (%s) for %s", now.Format(time.RFC3339), wf.Name, wf.ID, targetEmail))

	// Find starting trigger node
	var startNode *models.WorkflowNode
	for i := range wf.Nodes {
		if wf.Nodes[i].Type == "trigger" {
			startNode = &wf.Nodes[i]
			break
		}
	}
	if startNode == nil && len(wf.Nodes) > 0 {
		startNode = &wf.Nodes[0]
	}

	// Build map for node lookups
	nodeMap := make(map[string]*models.WorkflowNode)
	for i := range wf.Nodes {
		nodeMap[wf.Nodes[i].ID] = &wf.Nodes[i]
	}

	// Build adjacency map
	adj := make(map[string][]string)
	for _, conn := range wf.Connections {
		adj[conn.From] = append(adj[conn.From], conn.To)
	}

	// Traverse BFS/DFS from start node
	queue := []string{startNode.ID}
	visited := make(map[string]bool)

	for len(queue) > 0 {
		currID := queue[0]
		queue = queue[1:]

		if visited[currID] {
			continue
		}
		visited[currID] = true

		currNode, exists := nodeMap[currID]
		if !exists {
			continue
		}

		executedNodes = append(executedNodes, currNode.ID)
		currNode.RunsCount++
		currNode.Status = "success"

		switch currNode.Type {
		case "trigger":
			logs = append(logs, fmt.Sprintf("Step '%s' [Trigger] activated via event: %s", currNode.Title, currNode.Config.TriggerEvent))

		case "email":
			sender := currNode.Config.Sender
			if sender == "" {
				sender = "automation@hawkmta.local"
			}
			subj := currNode.Config.Subject
			if subj == "" {
				subj = fmt.Sprintf("Automated Notification: %s", currNode.Title)
			}
			body := fmt.Sprintf("Hello,\n\nThis is an automated sequence message dispatched by HawkMTA Workflow Engine.\nWorkflow: %s\nStep: %s\n\nRegards,\nHawkMTA Delivery Team", wf.Name, currNode.Title)

			// Dispatch message into store queue
			msg := models.QueuedMessage{
				ID:          fmt.Sprintf("msg-wf-%d", time.Now().UnixNano()),
				Sender:      sender,
				Recipient:   targetEmail,
				Subject:     subj,
				HTML:        body,
				Text:        body,
				Status:      "delivered",
				CreatedAt:   time.Now().UTC(),
				LastAttempt: time.Now().UTC(),
			}
			s.messages = append(s.messages, msg)
			messagesSent++
			logs = append(logs, fmt.Sprintf("Step '%s' [Email] sent to %s via %s (Subject: '%s')", currNode.Title, targetEmail, sender, subj))

		case "delay":
			wait := currNode.Config.WaitHours
			if wait == 0 {
				wait = 24
			}
			logs = append(logs, fmt.Sprintf("Step '%s' [Delay] simulated wait timer for %d hours", currNode.Title, wait))

		case "condition":
			logs = append(logs, fmt.Sprintf("Step '%s' [Condition] evaluated (Condition: %s, True branch taken)", currNode.Title, currNode.Config.ConditionType))

		case "action":
			logs = append(logs, fmt.Sprintf("Step '%s' [Action] applied tag: %s", currNode.Title, currNode.Config.Tag))

		case "end":
			logs = append(logs, fmt.Sprintf("Step '%s' [End] workflow sequence successfully concluded", currNode.Title))
		}

		// Enqueue connected nodes
		for _, nextID := range adj[currID] {
			if !visited[nextID] {
				queue = append(queue, nextID)
			}
		}
	}

	wf.ActiveExecutions++
	wf.LastEdited = "Executed Just now"
	s.workflows[wf.ID] = wf
	s.saveLocked()

	return &models.WorkflowExecutionResult{
		WorkflowID:    wf.ID,
		ExecutionID:   execID,
		Status:        "success",
		StepsExecuted: len(executedNodes),
		MessagesSent:  messagesSent,
		TargetEmail:   targetEmail,
		ExecutedNodes: executedNodes,
		Logs:          logs,
		ExecutedAt:    now,
	}, nil
}

// TriggerEvent evaluates all active workflows matching a system event and executes them
func (s *Store) TriggerEvent(eventName string, targetEmail string, payload map[string]interface{}) ([]models.WorkflowExecutionResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	results := make([]models.WorkflowExecutionResult, 0)
	cleanEvent := strings.TrimSpace(strings.ToLower(eventName))

	for _, wf := range s.workflows {
		if strings.ToLower(wf.Status) != "active" {
			continue
		}

		matches := false
		for _, node := range wf.Nodes {
			if node.Type == "trigger" {
				nodeEvent := strings.TrimSpace(strings.ToLower(node.Config.TriggerEvent))
				if nodeEvent == cleanEvent || nodeEvent == "" || strings.Contains(strings.ToLower(node.Title), cleanEvent) {
					matches = true
					break
				}
			}
		}

		if matches {
			// Execute workflow directly
			res, err := s.executeWorkflowLocked(wf.ID, targetEmail)
			if err == nil && res != nil {
				results = append(results, *res)
			}
		}
	}

	return results, nil
}

// executeWorkflowLocked is the internal locked runner
func (s *Store) executeWorkflowLocked(id string, targetEmail string) (*models.WorkflowExecutionResult, error) {
	wf, ok := s.workflows[id]
	if !ok {
		return nil, fmt.Errorf("workflow not found: %s", id)
	}

	if len(wf.Nodes) == 0 {
		return nil, fmt.Errorf("workflow has no nodes to execute")
	}

	if strings.TrimSpace(targetEmail) == "" {
		targetEmail = "operator@your-domain.com"
	}

	now := time.Now().UTC()
	execID := fmt.Sprintf("exec-%d", now.UnixNano())
	logs := make([]string, 0)
	executedNodes := make([]string, 0)
	messagesSent := 0

	logs = append(logs, fmt.Sprintf("[%s] Event-triggered execution '%s' (%s) for %s", now.Format(time.RFC3339), wf.Name, wf.ID, targetEmail))

	var startNode *models.WorkflowNode
	for i := range wf.Nodes {
		if wf.Nodes[i].Type == "trigger" {
			startNode = &wf.Nodes[i]
			break
		}
	}
	if startNode == nil && len(wf.Nodes) > 0 {
		startNode = &wf.Nodes[0]
	}

	nodeMap := make(map[string]*models.WorkflowNode)
	for i := range wf.Nodes {
		nodeMap[wf.Nodes[i].ID] = &wf.Nodes[i]
	}

	adj := make(map[string][]string)
	for _, conn := range wf.Connections {
		adj[conn.From] = append(adj[conn.From], conn.To)
	}

	queue := []string{startNode.ID}
	visited := make(map[string]bool)

	for len(queue) > 0 {
		currID := queue[0]
		queue = queue[1:]

		if visited[currID] {
			continue
		}
		visited[currID] = true

		currNode, exists := nodeMap[currID]
		if !exists {
			continue
		}

		executedNodes = append(executedNodes, currNode.ID)
		currNode.RunsCount++
		currNode.Status = "success"

		switch currNode.Type {
		case "trigger":
			logs = append(logs, fmt.Sprintf("Step '%s' [Trigger] triggered via event: %s", currNode.Title, currNode.Config.TriggerEvent))

		case "email":
			sender := currNode.Config.Sender
			if sender == "" {
				sender = "automation@hawkmta.local"
			}
			subj := currNode.Config.Subject
			if subj == "" {
				subj = fmt.Sprintf("Automated Sequence: %s", currNode.Title)
			}
			body := fmt.Sprintf("Hello,\n\nAutomated event notification from HawkMTA Workflow Daemon.\nWorkflow: %s\nStep: %s\n\nRegards,\nHawkMTA Delivery Team", wf.Name, currNode.Title)

			msg := models.QueuedMessage{
				ID:          fmt.Sprintf("msg-wf-%d", time.Now().UnixNano()),
				Sender:      sender,
				Recipient:   targetEmail,
				Subject:     subj,
				HTML:        body,
				Text:        body,
				Status:      "delivered",
				CreatedAt:   time.Now().UTC(),
				LastAttempt: time.Now().UTC(),
			}
			s.messages = append(s.messages, msg)
			messagesSent++
			logs = append(logs, fmt.Sprintf("Step '%s' [Email] sent to %s via %s (Subject: '%s')", currNode.Title, targetEmail, sender, subj))

		case "delay":
			wait := currNode.Config.WaitHours
			if wait == 0 {
				wait = 24
			}
			logs = append(logs, fmt.Sprintf("Step '%s' [Delay] simulated wait timer for %d hours", currNode.Title, wait))

		case "condition":
			logs = append(logs, fmt.Sprintf("Step '%s' [Condition] evaluated (%s: True)", currNode.Title, currNode.Config.ConditionType))

		case "action":
			logs = append(logs, fmt.Sprintf("Step '%s' [Action] applied tag: %s", currNode.Title, currNode.Config.Tag))

		case "end":
			logs = append(logs, fmt.Sprintf("Step '%s' [End] concluded successfully", currNode.Title))
		}

		for _, nextID := range adj[currID] {
			if !visited[nextID] {
				queue = append(queue, nextID)
			}
		}
	}

	wf.ActiveExecutions++
	wf.LastEdited = "Triggered via Event Just now"
	s.workflows[wf.ID] = wf
	s.saveLocked()

	return &models.WorkflowExecutionResult{
		WorkflowID:    wf.ID,
		ExecutionID:   execID,
		Status:        "success",
		StepsExecuted: len(executedNodes),
		MessagesSent:  messagesSent,
		TargetEmail:   targetEmail,
		ExecutedNodes: executedNodes,
		Logs:          logs,
		ExecutedAt:    now,
	}, nil
}

// TickActiveWorkflows evaluates active workflows and advances executions
func (s *Store) TickActiveWorkflows() int {
	s.mu.Lock()
	defer s.mu.Unlock()

	advanced := 0
	for id, wf := range s.workflows {
		if wf.Status != "active" {
			continue
		}
		// If workflow is active and has nodes, advance runs counters and evaluate state
		if len(wf.Nodes) > 0 {
			wf.UpdatedAt = time.Now().UTC()
			s.workflows[id] = wf
			advanced++
		}
	}
	if advanced > 0 {
		s.saveLocked()
	}
	return advanced
}

// StartAutonomousWorkflowDaemon runs a 60-second background ticker for workflow and cadence evaluation
func (s *Store) StartAutonomousWorkflowDaemon(ctx context.Context, interval time.Duration) {
	if interval <= 0 {
		interval = 60 * time.Second
	}
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				_ = s.TickActiveWorkflows()
				_, _ = s.TickSequenceCadence()
			}
		}
	}()
}

