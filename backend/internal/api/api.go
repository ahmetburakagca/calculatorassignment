// Package api exposes the calculator over HTTP. It decodes and validates
// requests, calls the calculator package, and writes JSON responses.
package api

import (
	"net/http"

	"github.com/ahmetburakagca/calculatorassignment/backend/internal/calculator"
)

// NewHandler returns the HTTP handler for the whole API. allowedOrigin is the
// browser origin that is allowed to call it.
func NewHandler(allowedOrigin string) http.Handler {
	mux := http.NewServeMux()

	mux.Handle("/api/health", allow(http.MethodGet, handleHealth))

	mux.Handle("/api/add", allow(http.MethodPost, handleBinary(calculator.Add)))
	mux.Handle("/api/subtract", allow(http.MethodPost, handleBinary(calculator.Subtract)))
	mux.Handle("/api/multiply", allow(http.MethodPost, handleBinary(calculator.Multiply)))
	mux.Handle("/api/divide", allow(http.MethodPost, handleBinary(calculator.Divide)))
	mux.Handle("/api/power", allow(http.MethodPost, handleBinary(calculator.Power)))
	mux.Handle("/api/percentage", allow(http.MethodPost, handleBinary(calculator.Percentage)))
	mux.Handle("/api/sqrt", allow(http.MethodPost, handleUnary(calculator.Sqrt)))

	// Everything else gets the same JSON error shape as the endpoints above.
	mux.HandleFunc("/", handleNotFound)

	return withCORS(allowedOrigin, mux)
}

// allow restricts an endpoint to a single HTTP method. As HTTP requires,
// an endpoint that accepts GET also accepts HEAD.
func allow(method string, next http.HandlerFunc) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		isHead := method == http.MethodGet && r.Method == http.MethodHead
		if r.Method != method && !isHead {
			w.Header().Set("Allow", method)
			writeError(w, &apiError{
				status:  http.StatusMethodNotAllowed,
				code:    "method_not_allowed",
				message: "this endpoint only accepts " + method,
			})
			return
		}
		next(w, r)
	})
}

func handleNotFound(w http.ResponseWriter, _ *http.Request) {
	writeError(w, &apiError{
		status:  http.StatusNotFound,
		code:    "not_found",
		message: "no such endpoint",
	})
}

// handleHealth reports that the API is up. The health check of the backend
// container in docker-compose.yml calls it.
func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// withCORS lets the frontend, which is served from a different origin,
// call the API from the browser.
func withCORS(allowedOrigin string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")

		if r.Header.Get("Origin") == allowedOrigin {
			w.Header().Set("Access-Control-Allow-Origin", allowedOrigin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		}

		// Preflight requests are answered here and never reach the routes.
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}
