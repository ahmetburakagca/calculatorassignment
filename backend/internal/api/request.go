package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"
)

// maxBodyBytes caps how much of a request body is read.
const maxBodyBytes = 1 << 20

// apiError is an error that is reported to the client.
type apiError struct {
	status  int
	code    string
	message string
}

type errorResponse struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func badRequest(code, message string) *apiError {
	return &apiError{status: http.StatusBadRequest, code: code, message: message}
}

// number is a number field of a request body. Decoding one never fails:
// whatever is wrong with the value is kept in problem, so that the handler
// can report it against the name of the field.
type number struct {
	value   float64
	problem string // empty when value is usable
}

const (
	problemNotANumber = "must be a number"
	problemOutOfRange = "is outside the supported numeric range"
)

func (n *number) UnmarshalJSON(literal []byte) error {
	if !isNumberLiteral(literal) {
		n.problem = problemNotANumber
		return nil
	}

	value, err := strconv.ParseFloat(string(literal), 64)
	// Too large to represent, or written as non-zero but so close to zero
	// that it would be read as zero.
	if err != nil || (value == 0 && writtenAsNonZero(literal)) {
		n.problem = problemOutOfRange
		return nil
	}

	n.value = value
	return nil
}

// isNumberLiteral reports whether a JSON value is a number: of all JSON
// values only numbers start with a digit or a minus sign.
func isNumberLiteral(literal []byte) bool {
	return len(literal) > 0 && (literal[0] == '-' || (literal[0] >= '0' && literal[0] <= '9'))
}

// writtenAsNonZero reports whether a JSON number has a non-zero digit before
// its exponent: "1e-400" and "0.001" do, "0e5" and "-0.0" do not.
func writtenAsNonZero(literal []byte) bool {
	mantissa, _, _ := bytes.Cut(bytes.ToLower(literal), []byte("e"))
	return bytes.ContainsAny(mantissa, "123456789")
}

// operand returns the value of a required number field, or the error to
// report when the field is missing or unusable.
func operand(name string, field *number) (float64, *apiError) {
	if field == nil {
		return 0, badRequest("missing_field", fmt.Sprintf("field %q is required and must be a number", name))
	}
	if field.problem != "" {
		return 0, badRequest("invalid_field", fmt.Sprintf("field %q %s", name, field.problem))
	}
	return field.value, nil
}

// decodeBody reads a single JSON object from the request body into target.
// It returns nil only when the body is well formed.
func decodeBody(w http.ResponseWriter, r *http.Request, target any) *apiError {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return &apiError{
				status:  http.StatusRequestEntityTooLarge,
				code:    "request_too_large",
				message: fmt.Sprintf("request body must not exceed %d bytes", maxBodyBytes),
			}
		}
		return badRequest("invalid_body", "request body could not be read")
	}

	body = bytes.TrimSpace(body)
	if len(body) == 0 {
		return badRequest("invalid_json", "request body is empty; send a JSON object")
	}

	if err := json.Unmarshal(body, target); err != nil {
		// Number fields never fail to decode, so a type error here means the
		// body as a whole is something other than an object.
		var typeError *json.UnmarshalTypeError
		if errors.As(err, &typeError) {
			return badRequest("invalid_json", "request body must be a JSON object")
		}
		return badRequest("invalid_json", "request body is not valid JSON")
	}

	// JSON null decodes without an error, but it is not an object.
	if body[0] != '{' {
		return badRequest("invalid_json", "request body must be a JSON object")
	}

	return nil
}

func writeError(w http.ResponseWriter, err *apiError) {
	writeJSON(w, err.status, errorResponse{Error: errorBody{Code: err.code, Message: err.message}})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("write response: %v", err)
	}
}
