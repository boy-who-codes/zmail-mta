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
)

// handleImportSuppressionsCSV parses an uploaded CSV and batch-creates suppression records
func (s *Server) handleImportSuppressionsCSV(w http.ResponseWriter, r *http.Request) {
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

	headers := records[0]
	emailIdx := -1
	reasonIdx := -1
	sourceIdx := -1

	for i, h := range headers {
		clean := strings.ToLower(strings.TrimSpace(h))
		if clean == "email" || clean == "email address" || clean == "email_address" {
			emailIdx = i
		} else if clean == "reason" || clean == "type" {
			reasonIdx = i
		} else if clean == "source" || clean == "source_code" {
			sourceIdx = i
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

		reason := "manual"
		if reasonIdx != -1 && len(row) > reasonIdx {
			rawReason := strings.ToLower(strings.TrimSpace(row[reasonIdx]))
			if rawReason != "" {
				reason = rawReason
			}
		}

		sourceCode := "CSV Import"
		if sourceIdx != -1 && len(row) > sourceIdx {
			rawSource := strings.TrimSpace(row[sourceIdx])
			if rawSource != "" {
				sourceCode = rawSource
			}
		}

		_, err := s.store.AddSuppression(email, reason, sourceCode, "default")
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

// handleExportSuppressionsCSV streams suppression entries as a CSV
func (s *Server) handleExportSuppressionsCSV(w http.ResponseWriter, r *http.Request) {
	suppressions := s.store.GetSuppressions("", "")

	var buf bytes.Buffer
	writer := csv.NewWriter(&buf)

	_ = writer.Write([]string{"id", "email", "reason", "source_code", "tenant", "created_at"})

	for _, sp := range suppressions {
		_ = writer.Write([]string{
			sp.ID,
			sp.Email,
			sp.Reason,
			sp.SourceCode,
			sp.Tenant,
			sp.CreatedAt.Format(time.RFC3339),
		})
	}
	writer.Flush()

	filename := fmt.Sprintf("hawkmta_suppressions_%s.csv", time.Now().Format("20060102_150405"))
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
}
