package store

import (
	"bufio"
	"fmt"
	"io"
	"net"
	"os"
	"strconv"
	"strings"
	"testing"
)

func TestAppendMessageToDovecotSent(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen failed: %v", err)
	}
	defer ln.Close()

	var receivedBody string
	var loggedIn bool
	done := make(chan struct{})

	go func() {
		defer close(done)
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		r := bufio.NewReader(conn)
		_, _ = conn.Write([]byte("* OK [CAPABILITY IMAP4rev1] Dovecot ready.\r\n"))

		for {
			line, err := r.ReadString('\n')
			if err != nil {
				return
			}
			trim := strings.TrimSpace(line)
			parts := strings.Fields(trim)
			if len(parts) < 2 {
				continue
			}
			tag, cmd := parts[0], strings.ToUpper(parts[1])
			switch cmd {
			case "LOGIN":
				loggedIn = true
				_, _ = conn.Write([]byte(fmt.Sprintf("%s OK Logged in\r\n", tag)))
			case "APPEND":
				// Extract literal size {N}
				start := strings.Index(trim, "{")
				end := strings.Index(trim, "}")
				n, _ := strconv.Atoi(trim[start+1 : end])
				_, _ = conn.Write([]byte("+ OK\r\n"))
				buf := make([]byte, n+2) // + trailing CRLF
				_, _ = io.ReadFull(r, buf)
				receivedBody = string(buf[:n])
				_, _ = conn.Write([]byte(fmt.Sprintf("%s OK Append completed\r\n", tag)))
			case "LOGOUT":
				_, _ = conn.Write([]byte("* BYE Logging out\r\n"))
				_, _ = conn.Write([]byte(fmt.Sprintf("%s OK Logout completed\r\n", tag)))
				return
			}
		}
	}()

	orig := os.Getenv("DOVECOT_IMAP")
	_ = os.Setenv("DOVECOT_IMAP", ln.Addr().String())
	defer os.Setenv("DOVECOT_IMAP", orig)

	raw := "From: alex@example.com\r\nTo: bob@example.com\r\nSubject: Hello\r\n\r\nTest Body"
	appendMessageToDovecotSent("alex@example.com", "secret123", raw)
	<-done

	if !loggedIn {
		t.Fatalf("expected IMAP LOGIN")
	}
	if receivedBody != raw {
		t.Fatalf("expected appended MIME %q, got %q", raw, receivedBody)
	}
}
