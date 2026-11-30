package api

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"mailops.io/backend/internal/models"
)

// handleImportContactsCSV parses an uploaded CSV and batch-creates contacts
func (s *Server) handleImportContactsCSV(w http.ResponseWriter, r *http.Request) {
	// Support either multipart/form-data or direct text/csv in body
	var rdr io.Reader = r.Body
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		if err := r.ParseMultipartForm(10 << 20); err == nil {
			file, _, err := r.FormFile("file")
			if err == nil {
				defer file.Close()
				rdr = file
			}
		}
	}

	csvReader := csv.NewReader(rdr)
	csvReader.TrimLeadingSpace = true

	records, err := csvReader.ReadAll()
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": "failed to parse CSV: %s"}`, err.Error()), http.StatusBadRequest)
		return
	}

	if len(records) < 2 {
		http.Error(w, `{"error": "CSV must contain at least a header and 1 data row"}`, http.StatusBadRequest)
		return
	}

	// Map headers
	headers := records[0]
	emailIdx := -1
	nameIdx := -1
	companyIdx := -1
	tagsIdx := -1

	for i, h := range headers {
		clean := strings.ToLower(strings.TrimSpace(h))
		if clean == "email" || clean == "email address" || clean == "email_address" {
			emailIdx = i
		} else if clean == "name" || clean == "full name" || clean == "first name" {
			nameIdx = i
		} else if clean == "company" || clean == "organization" {
			companyIdx = i
		} else if clean == "tags" || clean == "tag" {
			tagsIdx = i
		}
	}

	if emailIdx == -1 {
		http.Error(w, `{"error": "CSV header must contain an 'email' column"}`, http.StatusBadRequest)
		return
	}

	imported := 0
	skipped := 0
	var errorRows []string

	for rowIdx, row := range records[1:] {
		if len(row) <= emailIdx {
			skipped++
			continue
		}

		email := strings.TrimSpace(row[emailIdx])
		if email == "" || !strings.Contains(email, "@") {
			skipped++
			errorRows = append(errorRows, fmt.Sprintf("Row %d: invalid email '%s'", rowIdx+2, email))
			continue
		}

		name := ""
		if nameIdx != -1 && len(row) > nameIdx {
			name = strings.TrimSpace(row[nameIdx])
		}
		if name == "" {
			name = strings.Split(email, "@")[0]
		}

		company := ""
		if companyIdx != -1 && len(row) > companyIdx {
			company = strings.TrimSpace(row[companyIdx])
		}

		tags := []string{"CSV Import"}
		if tagsIdx != -1 && len(row) > tagsIdx {
			rawTags := strings.Split(row[tagsIdx], ";")
			if len(rawTags) == 1 {
				rawTags = strings.Split(row[tagsIdx], ",")
			}
			for _, t := range rawTags {
				cleanT := strings.TrimSpace(t)
				if cleanT != "" {
					tags = append(tags, cleanT)
				}
			}
		}

		c := models.Contact{
			Email:          email,
			Name:           name,
			Company:        company,
			Tags:           tags,
			Status:         "subscribed",
			DeliveryHealth: "optimal",
			CreatedAt:      time.Now().UTC(),
			LastActive:     "Never",
		}

		_, err := s.store.AddContact(c)
		if err != nil {
			skipped++
			errorRows = append(errorRows, fmt.Sprintf("Row %d: %s", rowIdx+2, err.Error()))
		} else {
			imported++
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"imported": imported,
		"skipped":  skipped,
		"total":    len(records) - 1,
		"errors":   errorRows,
	})
}

// handleExportContactsCSV streams the contacts database as a standard CSV
func (s *Server) handleExportContactsCSV(w http.ResponseWriter, r *http.Request) {
	contacts := s.store.GetContacts()

	var buf bytes.Buffer
	writer := csv.NewWriter(&buf)

	// Write Header
	_ = writer.Write([]string{"id", "email", "name", "company", "tags", "status", "delivery_health", "sent_count", "created_at"})

	for _, c := range contacts {
		_ = writer.Write([]string{
			c.ID,
			c.Email,
			c.Name,
			c.Company,
			strings.Join(c.Tags, ";"),
			c.Status,
			c.DeliveryHealth,
			fmt.Sprintf("%d", c.SentCount),
			c.CreatedAt.Format(time.RFC3339),
		})
	}
	writer.Flush()

	filename := fmt.Sprintf("hawkmta_contacts_%s.csv", time.Now().Format("20060102_150405"))
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
}
