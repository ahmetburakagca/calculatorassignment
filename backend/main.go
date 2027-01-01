package main

import (
	"log"
	"net/http"
	"os"

	"github.com/ahmetburakagca/calculatorassignment/backend/internal/api"
)

func main() {
	port := envOr("PORT", "8080")
	allowedOrigin := envOr("CORS_ALLOWED_ORIGIN", "http://localhost:5173")

	addr := ":" + port
	log.Printf("backend listening on http://localhost%s (allowed origin: %s)", addr, allowedOrigin)
	log.Fatal(http.ListenAndServe(addr, api.NewHandler(allowedOrigin)))
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
