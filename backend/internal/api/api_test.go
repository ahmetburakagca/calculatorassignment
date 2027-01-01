package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/ahmetburakagca/calculatorassignment/backend/internal/calculator"
)

const (
	allowedOrigin = "http://localhost:5173"
	otherOrigin   = "http://evil.example"
)

// binaryEndpoints are the endpoints that take {"a": ..., "b": ...}.
var binaryEndpoints = []string{
	"/api/add",
	"/api/subtract",
	"/api/multiply",
	"/api/divide",
	"/api/power",
	"/api/percentage",
}

// calculationEndpoints are all seven operations.
var calculationEndpoints = append([]string{"/api/sqrt"}, binaryEndpoints...)

// responseBody is every shape the API answers with.
type responseBody struct {
	Result *float64 `json:"result"`
	Status *string  `json:"status"`
	Error  *struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

// send runs one request through the full handler, CORS and routing included.
func send(t *testing.T, method, path, body string, headers ...string) *httptest.ResponseRecorder {
	t.Helper()

	request := httptest.NewRequest(method, path, strings.NewReader(body))
	for i := 0; i+1 < len(headers); i += 2 {
		request.Header.Set(headers[i], headers[i+1])
	}

	recorder := httptest.NewRecorder()
	NewHandler(allowedOrigin).ServeHTTP(recorder, request)
	return recorder
}

// decode reads a JSON response and fails on anything that is not one.
func decode(t *testing.T, recorder *httptest.ResponseRecorder) responseBody {
	t.Helper()

	if contentType := recorder.Header().Get("Content-Type"); contentType != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", contentType)
	}

	var body responseBody
	decoder := json.NewDecoder(bytes.NewReader(recorder.Body.Bytes()))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&body); err != nil {
		t.Fatalf("response is not the expected JSON: %v\nbody: %s", err, recorder.Body.String())
	}
	return body
}

// expectResult asserts a 200 response carrying exactly the given result.
func expectResult(t *testing.T, recorder *httptest.ResponseRecorder, want float64) {
	t.Helper()

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200\nbody: %s", recorder.Code, recorder.Body.String())
	}
	body := decode(t, recorder)
	if body.Error != nil {
		t.Fatalf("unexpected error in a successful response: %+v", *body.Error)
	}
	if body.Result == nil {
		t.Fatalf("response has no result\nbody: %s", recorder.Body.String())
	}
	if *body.Result != want {
		t.Errorf("result = %v, want %v", *body.Result, want)
	}
}

// expectError asserts an error response and returns its message.
func expectError(t *testing.T, recorder *httptest.ResponseRecorder, wantStatus int, wantCode string) string {
	t.Helper()

	if recorder.Code != wantStatus {
		t.Fatalf("status = %d, want %d\nbody: %s", recorder.Code, wantStatus, recorder.Body.String())
	}
	body := decode(t, recorder)
	if body.Result != nil {
		t.Errorf("error response carries a result: %v", *body.Result)
	}
	if body.Error == nil {
		t.Fatalf("response has no error\nbody: %s", recorder.Body.String())
	}
	if body.Error.Code != wantCode {
		t.Errorf("error code = %q, want %q", body.Error.Code, wantCode)
	}
	if body.Error.Message == "" {
		t.Errorf("error message is empty")
	}
	return body.Error.Message
}

func TestOperationsReturnResults(t *testing.T) {
	cases := []struct {
		name string
		path string
		body string
		want float64
	}{
		{"add", "/api/add", `{"a":2,"b":3}`, 5},
		{"add negative numbers", "/api/add", `{"a":-2,"b":-3}`, -5},
		{"add decimals without noise", "/api/add", `{"a":0.1,"b":0.2}`, 0.3},
		{"add explicit zeros", "/api/add", `{"a":0,"b":0}`, 0},
		{"add exponent notation", "/api/add", `{"a":1e3,"b":2.5e-1}`, 1000.25},
		{"subtract", "/api/subtract", `{"a":2,"b":3.5}`, -1.5},
		{"multiply", "/api/multiply", `{"a":-4,"b":2.5}`, -10},
		{"multiply to zero", "/api/multiply", `{"a":-1,"b":0}`, 0},
		{"divide", "/api/divide", `{"a":7,"b":2}`, 3.5},
		{"divide zero by a number", "/api/divide", `{"a":0,"b":5}`, 0},
		{"power", "/api/power", `{"a":2,"b":10}`, 1024},
		{"power with negative exponent", "/api/power", `{"a":2,"b":-2}`, 0.25},
		{"power with fractional exponent", "/api/power", `{"a":9,"b":0.5}`, 3},
		{"percentage", "/api/percentage", `{"a":200,"b":15}`, 30},
		{"sqrt", "/api/sqrt", `{"value":9}`, 3},
		{"sqrt of zero", "/api/sqrt", `{"value":0}`, 0},
		{"sqrt rounded", "/api/sqrt", `{"value":2}`, 1.4142135623731},
		{"whitespace around the body", "/api/add", "  \n{\"a\":1,\"b\":2}\n  ", 3},
		{"fields in any order", "/api/subtract", `{"b":1,"a":5}`, 4},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			expectResult(t, send(t, http.MethodPost, tc.path, tc.body), tc.want)
		})
	}
}

func TestSuccessBodyIsExactlyTheResult(t *testing.T) {
	recorder := send(t, http.MethodPost, "/api/add", `{"a":2,"b":3}`)

	if got, want := recorder.Body.String(), "{\"result\":5}\n"; got != want {
		t.Errorf("body = %q, want %q", got, want)
	}
}

func TestZeroResultIsNeverNegativeZero(t *testing.T) {
	recorder := send(t, http.MethodPost, "/api/multiply", `{"a":-1,"b":0}`)

	if got, want := recorder.Body.String(), "{\"result\":0}\n"; got != want {
		t.Errorf("body = %q, want %q", got, want)
	}
}

func TestCalculationErrors(t *testing.T) {
	cases := []struct {
		name     string
		path     string
		body     string
		wantCode string
	}{
		{"divide by zero", "/api/divide", `{"a":1,"b":0}`, "division_by_zero"},
		{"zero divided by zero", "/api/divide", `{"a":0,"b":0}`, "division_by_zero"},
		{"divide by negative zero", "/api/divide", `{"a":1,"b":-0.0}`, "division_by_zero"},
		{"zero to a negative power", "/api/power", `{"a":0,"b":-1}`, "division_by_zero"},
		{"sqrt of a negative", "/api/sqrt", `{"value":-4}`, "negative_square_root"},
		{"negative base with fractional exponent", "/api/power", `{"a":-8,"b":0.5}`, "undefined_result"},
		{"add overflows", "/api/add", `{"a":1e308,"b":1e308}`, "result_out_of_range"},
		{"subtract overflows", "/api/subtract", `{"a":-1e308,"b":1e308}`, "result_out_of_range"},
		{"multiply overflows", "/api/multiply", `{"a":1e200,"b":1e200}`, "result_out_of_range"},
		{"divide overflows", "/api/divide", `{"a":1e308,"b":1e-10}`, "result_out_of_range"},
		{"power overflows", "/api/power", `{"a":10,"b":1000}`, "result_out_of_range"},
		{"percentage overflows", "/api/percentage", `{"a":1e308,"b":1e5}`, "result_out_of_range"},
		{"multiply underflows", "/api/multiply", `{"a":1e-200,"b":1e-200}`, "result_out_of_range"},
		{"divide underflows", "/api/divide", `{"a":1e-300,"b":1e300}`, "result_out_of_range"},
		{"power underflows", "/api/power", `{"a":10,"b":-1000}`, "result_out_of_range"},
		{"percentage underflows", "/api/percentage", `{"a":1e-300,"b":1e-30}`, "result_out_of_range"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := send(t, http.MethodPost, tc.path, tc.body)
			expectError(t, recorder, http.StatusUnprocessableEntity, tc.wantCode)
		})
	}
}

func TestOutOfRangeMessageSaysWhichWay(t *testing.T) {
	tooLarge := expectError(t,
		send(t, http.MethodPost, "/api/multiply", `{"a":1e200,"b":1e200}`),
		http.StatusUnprocessableEntity, "result_out_of_range")
	if !strings.Contains(tooLarge, "too large") {
		t.Errorf("overflow message = %q, want it to say the result is too large", tooLarge)
	}

	tooSmall := expectError(t,
		send(t, http.MethodPost, "/api/multiply", `{"a":1e-200,"b":1e-200}`),
		http.StatusUnprocessableEntity, "result_out_of_range")
	if !strings.Contains(tooSmall, "too small") {
		t.Errorf("underflow message = %q, want it to say the result is too small", tooSmall)
	}
}

func TestInvalidBody(t *testing.T) {
	cases := []struct {
		name     string
		body     string
		wantCode string
	}{
		{"empty", ``, "invalid_json"},
		{"whitespace only", "  \n ", "invalid_json"},
		{"broken JSON", `{"a":1,`, "invalid_json"},
		{"not JSON", `hello`, "invalid_json"},
		{"array", `[1,2]`, "invalid_json"},
		{"bare number", `5`, "invalid_json"},
		{"bare string", `"text"`, "invalid_json"},
		{"null", `null`, "invalid_json"},
		{"NaN literal", `{"a":NaN,"b":1}`, "invalid_json"},
		{"Infinity literal", `{"a":Infinity,"b":1}`, "invalid_json"},
		{"second object after the first", `{"a":1,"b":2} {"a":3}`, "invalid_json"},
		{"trailing garbage", `{"a":1,"b":2}xyz`, "invalid_json"},
	}

	for _, path := range []string{"/api/add", "/api/sqrt"} {
		for _, tc := range cases {
			t.Run(path+"/"+tc.name, func(t *testing.T) {
				recorder := send(t, http.MethodPost, path, tc.body)
				expectError(t, recorder, http.StatusBadRequest, tc.wantCode)
			})
		}
	}
}

func TestInvalidFieldsOnEveryBinaryEndpoint(t *testing.T) {
	cases := []struct {
		name      string
		body      string
		wantCode  string
		wantField string
	}{
		{"empty object", `{}`, "missing_field", `"a"`},
		{"missing a", `{"b":1}`, "missing_field", `"a"`},
		{"missing b", `{"a":1}`, "missing_field", `"b"`},
		{"null a", `{"a":null,"b":2}`, "missing_field", `"a"`},
		{"null b", `{"a":1,"b":null}`, "missing_field", `"b"`},
		{"only unrelated fields", `{"value":9}`, "missing_field", `"a"`},
		{"string a", `{"a":"2","b":3}`, "invalid_field", `"a"`},
		{"string b", `{"a":2,"b":"3"}`, "invalid_field", `"b"`},
		{"boolean a", `{"a":true,"b":3}`, "invalid_field", `"a"`},
		{"object a", `{"a":{},"b":3}`, "invalid_field", `"a"`},
		{"array b", `{"a":1,"b":[2]}`, "invalid_field", `"b"`},
		{"a too large to read", `{"a":1e999,"b":1}`, "invalid_field", `"a"`},
		{"b too large to read", `{"a":1,"b":-1e999}`, "invalid_field", `"b"`},
		{"a too small to read", `{"a":1e-400,"b":1}`, "invalid_field", `"a"`},
		{"b too small to read", `{"a":1,"b":-1E-400}`, "invalid_field", `"b"`},
		{"a too small to read, written out in full", `{"a":0.` + strings.Repeat("0", 400) + `1,"b":1}`, "invalid_field", `"a"`},
	}

	for _, path := range binaryEndpoints {
		for _, tc := range cases {
			t.Run(path+"/"+tc.name, func(t *testing.T) {
				recorder := send(t, http.MethodPost, path, tc.body)
				message := expectError(t, recorder, http.StatusBadRequest, tc.wantCode)
				if !strings.Contains(message, tc.wantField) {
					t.Errorf("message = %q, want it to name field %s", message, tc.wantField)
				}
			})
		}
	}
}

func TestInvalidFieldsOnSqrt(t *testing.T) {
	cases := []struct {
		name     string
		body     string
		wantCode string
	}{
		{"empty object", `{}`, "missing_field"},
		{"null value", `{"value":null}`, "missing_field"},
		{"binary fields instead of value", `{"a":9,"b":2}`, "missing_field"},
		{"string value", `{"value":"nine"}`, "invalid_field"},
		{"boolean value", `{"value":false}`, "invalid_field"},
		{"value too large to read", `{"value":1e999}`, "invalid_field"},
		{"value too small to read", `{"value":1e-400}`, "invalid_field"},
		{"value too small to read, written out in full", `{"value":0.` + strings.Repeat("0", 400) + `1}`, "invalid_field"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := send(t, http.MethodPost, "/api/sqrt", tc.body)
			message := expectError(t, recorder, http.StatusBadRequest, tc.wantCode)
			if !strings.Contains(message, `"value"`) {
				t.Errorf("message = %q, want it to name field \"value\"", message)
			}
		})
	}
}

func TestNumberThatCannotBeReadIsReportedAsOutOfRange(t *testing.T) {
	for name, body := range map[string]string{
		"too large": `{"a":1e999,"b":1}`,
		"too small": `{"a":1e-400,"b":1}`,
	} {
		t.Run(name, func(t *testing.T) {
			message := expectError(t,
				send(t, http.MethodPost, "/api/add", body),
				http.StatusBadRequest, "invalid_field")

			if !strings.Contains(message, "range") {
				t.Errorf("message = %q, want it to say the number is out of range", message)
			}
		})
	}
}

// A number written as non-zero must never be read as zero: that would turn
// 1 / 1e-400 into a division by zero and 1e-400 + 5 into exactly 5.
func TestNumberTooSmallToReadIsNotTreatedAsZero(t *testing.T) {
	recorder := send(t, http.MethodPost, "/api/divide", `{"a":1,"b":1e-400}`)

	expectError(t, recorder, http.StatusBadRequest, "invalid_field")
}

func TestZeroAndTinyNumbersAreStillAccepted(t *testing.T) {
	cases := []struct {
		name string
		path string
		body string
		want float64
	}{
		{"plain zeros", "/api/add", `{"a":0,"b":0}`, 0},
		{"zero with decimals", "/api/add", `{"a":0.000,"b":5}`, 5},
		{"negative zero", "/api/add", `{"a":-0.0,"b":5}`, 5},
		{"zero with an exponent", "/api/add", `{"a":0e5,"b":5}`, 5},
		{"zero with a huge negative exponent", "/api/add", `{"a":0E-400,"b":5}`, 5},
		{"smallest kind of number that can be represented", "/api/add", `{"a":1e-320,"b":0}`, 1e-320},
		{"square root of a written-out zero", "/api/sqrt", `{"value":0.0e-10}`, 0},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			expectResult(t, send(t, http.MethodPost, tc.path, tc.body), tc.want)
		})
	}
}

func TestBodySizeLimit(t *testing.T) {
	const payload = `{"a":1,"b":2}`

	t.Run("exactly at the limit is accepted", func(t *testing.T) {
		body := payload + strings.Repeat(" ", maxBodyBytes-len(payload))
		expectResult(t, send(t, http.MethodPost, "/api/add", body), 3)
	})

	t.Run("one byte over the limit is rejected", func(t *testing.T) {
		body := payload + strings.Repeat(" ", maxBodyBytes-len(payload)+1)
		recorder := send(t, http.MethodPost, "/api/add", body)
		expectError(t, recorder, http.StatusRequestEntityTooLarge, "request_too_large")
	})
}

func TestUnreadableBody(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/api/add", iotest.ErrReader(errors.New("connection reset")))
	recorder := httptest.NewRecorder()

	NewHandler(allowedOrigin).ServeHTTP(recorder, request)

	expectError(t, recorder, http.StatusBadRequest, "invalid_body")
}

func TestWrongMethod(t *testing.T) {
	for _, path := range calculationEndpoints {
		for _, method := range []string{http.MethodGet, http.MethodHead, http.MethodPut, http.MethodPatch, http.MethodDelete} {
			t.Run(method+" "+path, func(t *testing.T) {
				recorder := send(t, method, path, `{"a":1,"b":2,"value":4}`)

				expectError(t, recorder, http.StatusMethodNotAllowed, "method_not_allowed")
				if allow := recorder.Header().Get("Allow"); allow != http.MethodPost {
					t.Errorf("Allow = %q, want POST", allow)
				}
			})
		}
	}

	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete} {
		t.Run(method+" /api/health", func(t *testing.T) {
			recorder := send(t, method, "/api/health", "")

			expectError(t, recorder, http.StatusMethodNotAllowed, "method_not_allowed")
			if allow := recorder.Header().Get("Allow"); allow != http.MethodGet {
				t.Errorf("Allow = %q, want GET", allow)
			}
		})
	}
}

func TestUnknownEndpoint(t *testing.T) {
	cases := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/"},
		{http.MethodGet, "/api"},
		{http.MethodPost, "/api/modulo"},
		{http.MethodPost, "/add"},
		{http.MethodGet, "/api/health/deep"},
	}

	for _, tc := range cases {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			recorder := send(t, tc.method, tc.path, `{"a":1,"b":2}`)
			expectError(t, recorder, http.StatusNotFound, "not_found")
		})
	}
}

func TestHealth(t *testing.T) {
	t.Run("GET", func(t *testing.T) {
		recorder := send(t, http.MethodGet, "/api/health", "")

		if recorder.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", recorder.Code)
		}
		body := decode(t, recorder)
		if body.Status == nil || *body.Status != "ok" {
			t.Errorf("body = %s, want status ok", recorder.Body.String())
		}
	})

	t.Run("HEAD", func(t *testing.T) {
		recorder := send(t, http.MethodHead, "/api/health", "")

		if recorder.Code != http.StatusOK {
			t.Errorf("status = %d, want 200", recorder.Code)
		}
	})
}

func TestCORS(t *testing.T) {
	const (
		allowOrigin  = "Access-Control-Allow-Origin"
		allowMethods = "Access-Control-Allow-Methods"
		allowHeaders = "Access-Control-Allow-Headers"
	)

	t.Run("allowed origin gets the headers on a result", func(t *testing.T) {
		recorder := send(t, http.MethodPost, "/api/add", `{"a":2,"b":3}`, "Origin", allowedOrigin)

		expectResult(t, recorder, 5)
		if got := recorder.Header().Get(allowOrigin); got != allowedOrigin {
			t.Errorf("%s = %q, want %q", allowOrigin, got, allowedOrigin)
		}
	})

	t.Run("allowed origin gets the headers on an error", func(t *testing.T) {
		recorder := send(t, http.MethodPost, "/api/divide", `{"a":1,"b":0}`, "Origin", allowedOrigin)

		expectError(t, recorder, http.StatusUnprocessableEntity, "division_by_zero")
		if got := recorder.Header().Get(allowOrigin); got != allowedOrigin {
			t.Errorf("%s = %q, want %q", allowOrigin, got, allowedOrigin)
		}
	})

	t.Run("other origin gets no CORS headers", func(t *testing.T) {
		recorder := send(t, http.MethodPost, "/api/add", `{"a":2,"b":3}`, "Origin", otherOrigin)

		expectResult(t, recorder, 5)
		for _, header := range []string{allowOrigin, allowMethods, allowHeaders} {
			if got := recorder.Header().Get(header); got != "" {
				t.Errorf("%s = %q, want it absent", header, got)
			}
		}
	})

	t.Run("request without an origin gets no CORS headers", func(t *testing.T) {
		recorder := send(t, http.MethodGet, "/api/health", "")

		if got := recorder.Header().Get(allowOrigin); got != "" {
			t.Errorf("%s = %q, want it absent", allowOrigin, got)
		}
	})

	t.Run("preflight from the allowed origin", func(t *testing.T) {
		recorder := send(t, http.MethodOptions, "/api/add", "",
			"Origin", allowedOrigin,
			"Access-Control-Request-Method", "POST",
			"Access-Control-Request-Headers", "content-type")

		if recorder.Code != http.StatusNoContent {
			t.Errorf("status = %d, want 204", recorder.Code)
		}
		if recorder.Body.Len() != 0 {
			t.Errorf("body = %q, want it empty", recorder.Body.String())
		}
		if got := recorder.Header().Get(allowOrigin); got != allowedOrigin {
			t.Errorf("%s = %q, want %q", allowOrigin, got, allowedOrigin)
		}
		if got := recorder.Header().Get(allowMethods); !strings.Contains(got, http.MethodPost) {
			t.Errorf("%s = %q, want it to include POST", allowMethods, got)
		}
		if got := recorder.Header().Get(allowHeaders); !strings.Contains(got, "Content-Type") {
			t.Errorf("%s = %q, want it to include Content-Type", allowHeaders, got)
		}
	})

	t.Run("preflight from another origin is not granted", func(t *testing.T) {
		recorder := send(t, http.MethodOptions, "/api/add", "",
			"Origin", otherOrigin,
			"Access-Control-Request-Method", "POST")

		if recorder.Code != http.StatusNoContent {
			t.Errorf("status = %d, want 204", recorder.Code)
		}
		if got := recorder.Header().Get(allowOrigin); got != "" {
			t.Errorf("%s = %q, want it absent", allowOrigin, got)
		}
	})

	t.Run("responses vary by origin", func(t *testing.T) {
		for _, origin := range []string{allowedOrigin, otherOrigin, ""} {
			recorder := send(t, http.MethodGet, "/api/health", "", "Origin", origin)
			if got := recorder.Header().Get("Vary"); got != "Origin" {
				t.Errorf("origin %q: Vary = %q, want Origin", origin, got)
			}
		}
	})
}

func TestCalculationErrorMapping(t *testing.T) {
	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantCode   string
	}{
		{"division by zero", calculator.ErrDivisionByZero, http.StatusUnprocessableEntity, "division_by_zero"},
		{"negative square root", calculator.ErrNegativeSquareRoot, http.StatusUnprocessableEntity, "negative_square_root"},
		{"undefined result", calculator.ErrUndefinedResult, http.StatusUnprocessableEntity, "undefined_result"},
		{"result too large", calculator.ErrResultTooLarge, http.StatusUnprocessableEntity, "result_out_of_range"},
		{"result too small", calculator.ErrResultTooSmall, http.StatusUnprocessableEntity, "result_out_of_range"},
		{"wrapped calculator error", fmt.Errorf("divide: %w", calculator.ErrDivisionByZero), http.StatusUnprocessableEntity, "division_by_zero"},
		{"unknown error", errors.New("something else"), http.StatusInternalServerError, "internal_error"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := calculationError(tc.err)

			if got.status != tc.wantStatus {
				t.Errorf("status = %d, want %d", got.status, tc.wantStatus)
			}
			if got.code != tc.wantCode {
				t.Errorf("code = %q, want %q", got.code, tc.wantCode)
			}
			if got.message == "" {
				t.Errorf("message is empty")
			}
		})
	}
}

func TestUnknownErrorDoesNotLeakItsText(t *testing.T) {
	got := calculationError(errors.New("secret internal detail"))

	if strings.Contains(got.message, "secret internal detail") {
		t.Errorf("message = %q, want the internal error text kept out of it", got.message)
	}
}

func TestWriteJSONLogsWhenThePayloadCannotBeEncoded(t *testing.T) {
	var logged bytes.Buffer
	previous := log.Writer()
	log.SetOutput(&logged)
	t.Cleanup(func() { log.SetOutput(previous) })

	// JSON has no representation for infinity, so encoding must fail.
	writeJSON(httptest.NewRecorder(), http.StatusOK, resultResponse{Result: math.Inf(1)})

	if !strings.Contains(logged.String(), "write response") {
		t.Errorf("log = %q, want the encoding failure to be logged", logged.String())
	}
}
