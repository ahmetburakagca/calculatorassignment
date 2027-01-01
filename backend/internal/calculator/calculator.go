// Package calculator implements the arithmetic behind the API.
// It knows nothing about HTTP: every operation takes numbers and returns
// either a valid result or one of the errors declared below.
package calculator

import (
	"errors"
	"math"
	"strconv"
)

var (
	// ErrDivisionByZero is returned when an operation would divide by zero.
	ErrDivisionByZero = errors.New("division by zero is not allowed")

	// ErrNegativeSquareRoot is returned for the square root of a negative number.
	ErrNegativeSquareRoot = errors.New("square root of a negative number is not a real number")

	// ErrUndefinedResult is returned when the result is not a real number,
	// for example a negative base raised to a fractional exponent.
	ErrUndefinedResult = errors.New("the result is not a real number")

	// ErrResultTooLarge is returned when the result is too large to be
	// represented as a number.
	ErrResultTooLarge = errors.New("the result is too large to be represented")

	// ErrResultTooSmall is returned when the result is not zero but is too
	// close to zero to be represented as a number.
	ErrResultTooSmall = errors.New("the result is too small to be represented")
)

// significantDigits is the precision results are rounded to. A 64-bit float
// holds 15 decimal digits reliably; the digits beyond that are the rounding
// noise behind answers such as 0.1 + 0.2 = 0.30000000000000004.
const significantDigits = 15

// Add returns a + b.
func Add(a, b float64) (float64, error) {
	return checked(a + b)
}

// Subtract returns a - b.
func Subtract(a, b float64) (float64, error) {
	return checked(a - b)
}

// Multiply returns a * b.
func Multiply(a, b float64) (float64, error) {
	result := a * b
	if result == 0 && a != 0 && b != 0 {
		return 0, ErrResultTooSmall
	}
	return checked(result)
}

// Divide returns a / b.
func Divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	result := a / b
	if result == 0 && a != 0 {
		return 0, ErrResultTooSmall
	}
	return checked(result)
}

// Power returns base raised to exponent.
func Power(base, exponent float64) (float64, error) {
	// Zero to a negative power is 1 / 0^n.
	if base == 0 && exponent < 0 {
		return 0, ErrDivisionByZero
	}
	result := math.Pow(base, exponent)
	if result == 0 && base != 0 {
		return 0, ErrResultTooSmall
	}
	return checked(result)
}

// Sqrt returns the square root of value.
func Sqrt(value float64) (float64, error) {
	if value < 0 {
		return 0, ErrNegativeSquareRoot
	}
	return checked(math.Sqrt(value))
}

// Percentage returns percent percent of value: Percentage(200, 15) is 30.
func Percentage(value, percent float64) (float64, error) {
	// Multiplying first keeps everyday inputs exact (200 * 15 / 100 == 30).
	result := value * percent / 100
	if math.IsInf(result, 0) {
		// The intermediate product overflowed; the final result may still fit.
		result = value * (percent / 100)
	}
	if result == 0 && value != 0 && percent != 0 {
		return 0, ErrResultTooSmall
	}
	return checked(result)
}

// checked rejects results that are not valid finite numbers and rounds the
// ones that are.
func checked(result float64) (float64, error) {
	switch {
	case math.IsNaN(result):
		return 0, ErrUndefinedResult
	case math.IsInf(result, 0):
		return 0, ErrResultTooLarge
	case result == 0:
		// Normalise negative zero so callers never see "-0".
		return 0, nil
	}
	return round(result), nil
}

// round trims a result to significantDigits. Whole numbers are returned
// untouched: they are already exact, and rounding would corrupt large ones.
func round(result float64) float64 {
	if result == math.Trunc(result) {
		return result
	}
	rounded, err := strconv.ParseFloat(strconv.FormatFloat(result, 'g', significantDigits, 64), 64)
	if err != nil {
		return result
	}
	return rounded
}
