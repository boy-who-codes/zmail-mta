package ml

import (
	"encoding/json"
	"math"
	"math/rand"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// ArmStats stores Beta(Alpha, Beta) parameters and EWMA error telemetry for an (arm, isp) pair.
type ArmStats struct {
	Arm          string    `json:"arm"`
	ISP          string    `json:"isp"`
	Alpha        float64   `json:"alpha"`
	Beta         float64   `json:"beta"`
	Successes    int64     `json:"successes"`
	Failures     int64     `json:"failures"`
	EWMAError    float64   `json:"ewma_error"`
	EWMAVar      float64   `json:"ewma_var"`
	AnomalyAlert bool      `json:"anomaly_alert"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// ArmScore summarizes a ranked arm for API telemetry and routing.
type ArmScore struct {
	Arm          string  `json:"arm"`
	ISP          string  `json:"isp"`
	ExpectedRate float64 `json:"expected_rate"`
	SampledScore float64 `json:"sampled_score"`
	Successes    int64   `json:"successes"`
	Failures     int64   `json:"failures"`
	EWMAError    float64 `json:"ewma_error"`
	AnomalyAlert bool    `json:"anomaly_alert"`
}

// DeliveryBandit implements Thompson Sampling + EWMA anomaly detection for IP/mailbox routing.
type DeliveryBandit struct {
	mu       sync.RWMutex
	filePath string
	arms     map[string]*ArmStats
	rng      *rand.Rand
	dirty    bool
}

var (
	defaultBanditOnce sync.Once
	defaultBandit     *DeliveryBandit
)

func resolveBanditPath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "ml-bandit.json")
		}
	}
	return filepath.Join("data", "ml-bandit.json")
}

// GetBandit returns the singleton DeliveryBandit persisted to disk.
func GetBandit() *DeliveryBandit {
	defaultBanditOnce.Do(func() {
		b := &DeliveryBandit{
			filePath: resolveBanditPath(),
			arms:     make(map[string]*ArmStats),
			rng:      rand.New(rand.NewSource(time.Now().UnixNano())),
		}
		b.load()
		go b.flushLoop()
		defaultBandit = b
	})
	return defaultBandit
}

func armKey(arm, isp string) string {
	normISP := strings.ToLower(strings.TrimSpace(isp))
	if normISP == "" {
		normISP = "global"
	}
	return strings.ToLower(strings.TrimSpace(arm)) + "|" + normISP
}

func (b *DeliveryBandit) load() {
	data, err := os.ReadFile(b.filePath)
	if err != nil {
		return
	}
	var list []*ArmStats
	if json.Unmarshal(data, &list) == nil {
		for _, item := range list {
			b.arms[armKey(item.Arm, item.ISP)] = item
		}
	}
}

func (b *DeliveryBandit) flushLoop() {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		b.mu.Lock()
		if !b.dirty {
			b.mu.Unlock()
			continue
		}
		list := make([]*ArmStats, 0, len(b.arms))
		for _, item := range b.arms {
			cp := *item
			list = append(list, &cp)
		}
		b.dirty = false
		b.mu.Unlock()

		_ = os.MkdirAll(filepath.Dir(b.filePath), 0755)
		if data, err := json.Marshal(list); err == nil {
			_ = os.WriteFile(b.filePath, data, 0644)
		}
	}
}

// RecordOutcome updates Beta(alpha, beta) and EWMA anomaly state for an (arm, isp) pair.
func (b *DeliveryBandit) RecordOutcome(arm, isp string, success bool) {
	if strings.TrimSpace(arm) == "" {
		return
	}
	key := armKey(arm, isp)
	normISP := strings.ToLower(strings.TrimSpace(isp))
	if normISP == "" {
		normISP = "global"
	}

	b.mu.Lock()
	defer b.mu.Unlock()

	st, ok := b.arms[key]
	if !ok {
		st = &ArmStats{
			Arm:   arm,
			ISP:   normISP,
			Alpha: 2.0, // optimistic uniform-like Beta(2,1) prior
			Beta:  1.0,
		}
		b.arms[key] = st
	}

	errVal := 0.0
	if success {
		st.Alpha += 1.0
		st.Successes++
	} else {
		st.Beta += 1.0
		st.Failures++
		errVal = 1.0
	}

	// EWMA + variance update (lambda = 0.15)
	const lambda = 0.15
	prevMean := st.EWMAError
	st.EWMAError = lambda*errVal + (1-lambda)*prevMean
	diff := errVal - prevMean
	st.EWMAVar = (1-lambda)*st.EWMAVar + lambda*(diff*diff)
	stdDev := math.Sqrt(st.EWMAVar)
	// Flag anomaly if rolling error rate exceeds 25% and >2.5 sigma above variance baseline
	st.AnomalyAlert = (st.Successes+st.Failures >= 10) && st.EWMAError > 0.25 && (errVal-prevMean) > 2.5*stdDev
	st.UpdatedAt = time.Now().UTC()
	b.dirty = true
}

// sampleGamma generates a Gamma(shape, 1) sample using Marsaglia & Tsang's method.
func (b *DeliveryBandit) sampleGamma(shape float64) float64 {
	if shape < 1.0 {
		u := b.rng.Float64()
		if u < 1e-12 {
			u = 1e-12
		}
		return b.sampleGamma(shape+1.0) * math.Pow(u, 1.0/shape)
	}
	d := shape - 1.0/3.0
	c := 1.0 / math.Sqrt(9.0*d)
	for {
		x := b.rng.NormFloat64()
		v := 1.0 + c*x
		if v <= 0 {
			continue
		}
		v = v * v * v
		u := b.rng.Float64()
		if u < 1.0-0.0331*(x*x)*(x*x) {
			return d * v
		}
		if math.Log(u) < 0.5*x*x+d*(1.0-v+math.Log(v)) {
			return d * v
		}
	}
}

func (b *DeliveryBandit) sampleBeta(alpha, beta float64) float64 {
	x := b.sampleGamma(math.Max(0.1, alpha))
	y := b.sampleGamma(math.Max(0.1, beta))
	if x+y == 0 {
		return 0.5
	}
	return x / (x + y)
}

// SelectBestArm picks the highest-scoring arm for an ISP using Thompson Sampling.
func (b *DeliveryBandit) SelectBestArm(candidates []string, isp string) string {
	if len(candidates) == 0 {
		return ""
	}
	if len(candidates) == 1 {
		return candidates[0]
	}

	b.mu.Lock()
	defer b.mu.Unlock()

	bestArm := candidates[0]
	bestScore := -1.0
	for _, arm := range candidates {
		st, ok := b.arms[armKey(arm, isp)]
		alpha, beta := 2.0, 1.0
		penalty := 0.0
		if ok {
			alpha, beta = st.Alpha, st.Beta
			if st.AnomalyAlert {
				penalty = 0.25
			}
		}
		score := b.sampleBeta(alpha, beta) - penalty
		if score > bestScore {
			bestScore = score
			bestArm = arm
		}
	}
	return bestArm
}

// Snapshot returns ranked arm statistics for dashboard observability.
func (b *DeliveryBandit) Snapshot() []ArmScore {
	b.mu.RLock()
	defer b.mu.RUnlock()

	out := make([]ArmScore, 0, len(b.arms))
	for _, st := range b.arms {
		exp := st.Alpha / (st.Alpha + st.Beta)
		out = append(out, ArmScore{
			Arm:          st.Arm,
			ISP:          st.ISP,
			ExpectedRate: math.Round(exp*1000) / 10,
			SampledScore: math.Round(exp*1000) / 10,
			Successes:    st.Successes,
			Failures:     st.Failures,
			EWMAError:    math.Round(st.EWMAError*1000) / 10,
			AnomalyAlert: st.AnomalyAlert,
		})
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].ExpectedRate > out[j].ExpectedRate
	})
	return out
}
