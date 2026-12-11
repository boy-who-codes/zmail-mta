package store

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"strings"
	"time"
)

func (s *Store) findMailboxCredentialsLocked(fromEmail string) (string, string, bool) {
	clean := strings.TrimSpace(strings.ToLower(fromEmail))
	if clean == "" {
		return "", "", false
	}
	for _, mb := range s.mailboxes {
		if strings.EqualFold(mb.Email, clean) && mb.Enabled && mb.Password != "" {
			return mb.Email, mb.Password, true
		}
	}
	return "", "", false
}

func imapQuote(v string) string {
	v = strings.ReplaceAll(v, `\`, `\\`)
	v = strings.ReplaceAll(v, `"`, `\"`)
	return `"` + v + `"`
}

func readIMAPUntilTag(r *bufio.Reader, tag string) (string, bool) {
	var lines []string
	for {
		line, err := r.ReadString('\n')
		if line != "" {
			lines = append(lines, line)
			trimmed := strings.TrimSpace(line)
			if strings.HasPrefix(trimmed, tag+" ") {
				ok := strings.HasPrefix(trimmed, tag+" OK")
				return strings.Join(lines, ""), ok
			}
		}
		if err != nil {
			return strings.Join(lines, ""), false
		}
	}
}

func sendIMAPAppend(conn net.Conn, r *bufio.Reader, tag, mailbox, rawMIME string) (string, bool) {
	// Normalize LF to CRLF for strict IMAP literal byte counting
	normalized := strings.ReplaceAll(rawMIME, "\r\n", "\n")
	normalized = strings.ReplaceAll(normalized, "\n", "\r\n")
	cmd := fmt.Sprintf("%s APPEND %s (\\Seen) {%d}\r\n", tag, imapQuote(mailbox), len(normalized))
	if _, err := conn.Write([]byte(cmd)); err != nil {
		return "", false
	}
	contLine, err := r.ReadString('\n')
	if err != nil || !strings.HasPrefix(strings.TrimSpace(contLine), "+") {
		return contLine, false
	}
	if _, err := conn.Write([]byte(normalized + "\r\n")); err != nil {
		return "", false
	}
	return readIMAPUntilTag(r, tag)
}

// appendMessageToDovecotSent stores a copy of an outgoing message in the sender's
// Dovecot "Sent" mailbox via IMAP APPEND so it is immediately visible in Roundcube Sent.
func appendMessageToDovecotSent(email, password, rawMIME string) {
	if email == "" || password == "" || rawMIME == "" {
		return
	}

	candidates := []string{}
	if envAddr := strings.TrimSpace(os.Getenv("DOVECOT_IMAP")); envAddr != "" {
		candidates = append(candidates, envAddr)
	}
	candidates = append(candidates, "dovecot:143", "127.0.0.1:143")

	var conn net.Conn
	var err error
	for _, addr := range candidates {
		conn, err = net.DialTimeout("tcp", addr, 3*time.Second)
		if err == nil {
			break
		}
	}
	if conn == nil {
		return
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(8 * time.Second))

	r := bufio.NewReader(conn)
	if _, err := r.ReadString('\n'); err != nil {
		return
	}

	loginCmd := fmt.Sprintf("a1 LOGIN %s %s\r\n", imapQuote(email), imapQuote(password))
	if _, err := conn.Write([]byte(loginCmd)); err != nil {
		return
	}
	if _, ok := readIMAPUntilTag(r, "a1"); !ok {
		return
	}

	resp, ok := sendIMAPAppend(conn, r, "a2", "Sent", rawMIME)
	if !ok && strings.Contains(strings.ToUpper(resp), "TRYCREATE") {
		_, _ = conn.Write([]byte("a2b CREATE \"Sent\"\r\n"))
		_, _ = readIMAPUntilTag(r, "a2b")
		_, _ = conn.Write([]byte("a2c SUBSCRIBE \"Sent\"\r\n"))
		_, _ = readIMAPUntilTag(r, "a2c")
		_, _ = sendIMAPAppend(conn, r, "a3", "Sent", rawMIME)
	}

	_, _ = conn.Write([]byte("a4 LOGOUT\r\n"))
	_, _ = readIMAPUntilTag(r, "a4")
}
