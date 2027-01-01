package api

import (
	"errors"
	"net/http"

	"github.com/ahmetburakagca/calculatorassignment/backend/internal/calculator"
)

// binaryRequest is the body of operations on two numbers. Pointers tell a
// missing field apart from an explicit zero.
type binaryRequest struct {
	A *number `json:"a"`
	B *number `json:"b"`
}

// unaryRequest is the body of operations on a single number.
type unaryRequest struct {
	Value *number `json:"value"`
}

type resultResponse struct {
	Result float64 `json:"result"`
}

// handleBinary adapts a two-number calculator operation to an HTTP handler.
func handleBinary(operation func(a, b float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var request binaryRequest
		if err := decodeBody(w, r, &request); err != nil {
			writeError(w, err)
			return
		}
		a, err := operand("a", request.A)
		if err != nil {
			writeError(w, err)
			return
		}
		b, err := operand("b", request.B)
		if err != nil {
			writeError(w, err)
			return
		}

		result, calculationErr := operation(a, b)
		respond(w, result, calculationErr)
	}
}

// handleUnary adapts a one-number calculator operation to an HTTP handler.
func handleUnary(operation func(value float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var request unaryRequest
		if err := decodeBody(w, r, &request); err != nil {
			writeError(w, err)
			return
		}
		value, err := operand("value", request.Value)
		if err != nil {
			writeError(w, err)
			return
		}

		result, calculationErr := operation(value)
		respond(w, result, calculationErr)
	}
}

// respond writes the result of a calculation, or the error it produced.
func respond(w http.ResponseWriter, result float64, err error) {
	if err != nil {
		writeError(w, calculationError(err))
		return
	}
	writeJSON(w, http.StatusOK, resultResponse{Result: result})
}

// calculationError translates a calculator error into an API error. These
// requests were well formed, but the calculation has no valid answer.
func calculationError(err error) *apiError {
	code := ""
	switch {
	case errors.Is(err, calculator.ErrDivisionByZero):
		code = "division_by_zero"
	case errors.Is(err, calculator.ErrNegativeSquareRoot):
		code = "negative_square_root"
	case errors.Is(err, calculator.ErrUndefinedResult):
		code = "undefined_result"
	case errors.Is(err, calculator.ErrResultTooLarge), errors.Is(err, calculator.ErrResultTooSmall):
		code = "result_out_of_range"
	default:
		return &apiError{
			status:  http.StatusInternalServerError,
			code:    "internal_error",
			message: "the calculation failed unexpectedly",
		}
	}
	return &apiError{status: http.StatusUnprocessableEntity, code: code, message: err.Error()}
}
