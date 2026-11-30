package models

import "time"

// WorkflowNodeConfig holds configuration attributes for each workflow step
type WorkflowNodeConfig struct {
	Sender             string `json:"sender,omitempty"`
	Subject            string `json:"subject,omitempty"`
	Template           string `json:"template,omitempty"`
	WaitHours          int    `json:"waitHours,omitempty"`
	WaitDays           int    `json:"waitDays,omitempty"`
	BusinessWindowOnly bool   `json:"businessWindowOnly,omitempty"`
	ConditionType      string `json:"conditionType,omitempty"`
	TimeoutHours       int    `json:"timeoutHours,omitempty"`
	Tag                string `json:"tag,omitempty"`
	StopOnReply        bool   `json:"stopOnReply,omitempty"`
	TrackOpens         bool   `json:"trackOpens,omitempty"`
	TrackClicks        bool   `json:"trackClicks,omitempty"`
	TriggerEvent       string `json:"triggerEvent,omitempty"`
	Filter             string `json:"filter,omitempty"`
}

// WorkflowNode represents a single visual block in the n8n canvas
type WorkflowNode struct {
	ID        string             `json:"id"`
	Type      string             `json:"type"` // trigger | email | delay | condition | action | end
	Category  string             `json:"category"`
	Title     string             `json:"title"`
	Subtitle  string             `json:"subtitle"`
	Icon      string             `json:"icon"`
	X         float64            `json:"x"`
	Y         float64            `json:"y"`
	Status    string             `json:"status"` // idle | running | success | error
	RunsCount int                `json:"runsCount"`
	Config    WorkflowNodeConfig `json:"config"`
}

// WorkflowConnection represents a directional bezier wire between two nodes
type WorkflowConnection struct {
	ID         string `json:"id"`
	From       string `json:"from"`
	To         string `json:"to"`
	FromOutput string `json:"fromOutput,omitempty"` // main | true | false
}

// Workflow is the top-level persisted sequence graph
type Workflow struct {
	ID               string               `json:"id"`
	Name             string               `json:"name"`
	FolderID         string               `json:"folderId"`
	FolderName       string               `json:"folderName"`
	Status           string               `json:"status"` // active | paused | draft
	Version          string               `json:"version"`
	Trigger          string               `json:"trigger"`
	StepCount        int                  `json:"stepCount"`
	LastEdited       string               `json:"lastEdited"`
	ActiveExecutions int                  `json:"activeExecutions"`
	Nodes            []WorkflowNode       `json:"nodes"`
	Connections      []WorkflowConnection `json:"connections"`
	CreatedAt        time.Time            `json:"created_at"`
	UpdatedAt        time.Time            `json:"updated_at"`
}

// WorkflowExecutionResult returns execution details when a workflow run is initiated
type WorkflowExecutionResult struct {
	WorkflowID    string    `json:"workflow_id"`
	ExecutionID   string    `json:"execution_id"`
	Status        string    `json:"status"` // success | failed | partial
	StepsExecuted int       `json:"steps_executed"`
	MessagesSent  int       `json:"messages_sent"`
	TargetEmail   string    `json:"target_email"`
	ExecutedNodes []string  `json:"executed_nodes"`
	Logs          []string  `json:"logs"`
	ExecutedAt    time.Time `json:"executed_at"`
}
