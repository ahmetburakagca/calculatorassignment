package main

import "testing"

func TestEnvOr(t *testing.T) {
	const key = "CALCULATOR_TEST_ENV_OR"

	t.Run("returns the variable when it is set", func(t *testing.T) {
		t.Setenv(key, "9090")

		if got := envOr(key, "8080"); got != "9090" {
			t.Errorf("envOr = %q, want %q", got, "9090")
		}
	})

	t.Run("returns the fallback when the variable is empty", func(t *testing.T) {
		t.Setenv(key, "")

		if got := envOr(key, "8080"); got != "8080" {
			t.Errorf("envOr = %q, want %q", got, "8080")
		}
	})

	t.Run("returns the fallback when the variable is not set", func(t *testing.T) {
		if got := envOr("CALCULATOR_TEST_ENV_OR_UNSET", "8080"); got != "8080" {
			t.Errorf("envOr = %q, want %q", got, "8080")
		}
	})
}
