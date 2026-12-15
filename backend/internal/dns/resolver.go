package dns

import (
	"context"
	"fmt"
	"net"
	"strings"
	"time"
)

// PublicResolver returns a DNS resolver that queries Cloudflare (1.1.1.1:53) directly,
// bypassing stale local /etc/resolv.conf or systemd-resolved caches.
func PublicResolver() *net.Resolver {
	return &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, network, address string) (net.Conn, error) {
			d := net.Dialer{Timeout: 4 * time.Second}
			if conn, err := d.DialContext(ctx, "udp", "1.1.1.1:53"); err == nil {
				return conn, nil
			}
			return d.DialContext(ctx, "udp", "8.8.8.8:53")
		},
	}
}

type VerificationResult struct {
	SPFValid    bool   `json:"spf_valid"`
	SPFRecord   string `json:"spf_record"`
	DKIMValid   bool   `json:"dkim_valid"`
	DKIMRecord  string `json:"dkim_record"`
	DMARCValid  bool   `json:"dmarc_valid"`
	DMARCRecord string `json:"dmarc_record"`
	PTRValid    bool   `json:"ptr_valid"`
	PTRRecord   string `json:"ptr_record"`
}

// extractDKIMPKey extracts the normalized base64 public key (p=...) from a DKIM TXT record.
func extractDKIMPKey(txt string) string {
	clean := strings.ReplaceAll(strings.ReplaceAll(strings.ReplaceAll(txt, "\"", ""), " ", ""), "\t", "")
	idx := strings.Index(clean, "p=")
	if idx == -1 {
		return ""
	}
	rest := clean[idx+2:]
	if semi := strings.IndexByte(rest, ';'); semi != -1 {
		rest = rest[:semi]
	}
	return strings.TrimSpace(rest)
}

// CheckDomain performs live DNS queries for SPF, DKIM, DMARC, and PTR
func CheckDomain(ctx context.Context, domainName, selector, expectedIP string) (*VerificationResult, error) {
	return CheckDomainWithDKIM(ctx, domainName, selector, expectedIP, "")
}

// CheckDomainWithDKIM performs live DNS queries and verifies that the DNS DKIM p= key matches expectedDKIMPub when provided.
func CheckDomainWithDKIM(ctx context.Context, domainName, selector, expectedIP, expectedDKIMPub string) (*VerificationResult, error) {
	resolver := PublicResolver()

	result := &VerificationResult{}

	// 1. Check SPF (TXT records on root domain)
	txts, err := resolver.LookupTXT(ctx, domainName)
	if err == nil {
		for _, txt := range txts {
			if strings.HasPrefix(txt, "v=spf1") {
				result.SPFRecord = txt
				result.SPFValid = true
				break
			}
		}
	}
	if !result.SPFValid {
		result.SPFRecord = "No SPF record found in DNS"
	}

	// 2. Check DKIM (TXT on selector._domainkey.domain)
	expectedP := extractDKIMPKey(expectedDKIMPub)
	var foundOtherDKIM string
	if selector != "" {
		dkimHost := fmt.Sprintf("%s._domainkey.%s", selector, domainName)
		dkimTxts, err := resolver.LookupTXT(ctx, dkimHost)
		if err == nil {
			for _, txt := range dkimTxts {
				if strings.Contains(txt, "v=DKIM1") || strings.Contains(txt, "p=") {
					if expectedP != "" && extractDKIMPKey(txt) != expectedP {
						foundOtherDKIM = txt
						continue
					}
					result.DKIMRecord = txt
					result.DKIMValid = true
					break
				}
			}
		}
	}
	if !result.DKIMValid {
		if foundOtherDKIM != "" {
			result.DKIMRecord = "DKIM key mismatch: DNS record does not match HawkMTA's current DKIM key (" + foundOtherDKIM + ")"
		} else {
			result.DKIMRecord = "No DKIM signature record found for selector"
		}
	}

	// 3. Check DMARC (TXT on _dmarc.domain)
	dmarcHost := fmt.Sprintf("_dmarc.%s", domainName)
	dmarcTxts, err := resolver.LookupTXT(ctx, dmarcHost)
	if err == nil {
		for _, txt := range dmarcTxts {
			if strings.HasPrefix(txt, "v=DMARC1") {
				result.DMARCRecord = txt
				result.DMARCValid = true
				break
			}
		}
	}
	if !result.DMARCValid {
		result.DMARCRecord = "No DMARC policy found in DNS"
	}

	// 4. Check PTR (Reverse DNS lookup of expected IP)
	if expectedIP != "" {
		names, err := resolver.LookupAddr(ctx, expectedIP)
		if err == nil && len(names) > 0 {
			result.PTRRecord = strings.TrimSuffix(names[0], ".")
			if strings.Contains(result.PTRRecord, domainName) {
				result.PTRValid = true
			}
		}
	}
	if !result.PTRValid {
		if result.PTRRecord == "" {
			result.PTRRecord = "No reverse DNS (PTR) record configured for IP"
		}
	}

	return result, nil
}
