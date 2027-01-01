package calculator

import (
	"errors"
	"math"
	"testing"
)

var (
	nan          = math.NaN()
	inf          = math.Inf(1)
	negativeInf  = math.Inf(-1)
	negativeZero = math.Copysign(0, -1)
)

// binaryCase is one call of a two-number operation. Exactly one of want and
// wantErr is meaningful: when wantErr is set the result must be zero.
type binaryCase struct {
	name    string
	a, b    float64
	want    float64
	wantErr error
}

func runBinary(t *testing.T, operation func(a, b float64) (float64, error), cases []binaryCase) {
	t.Helper()
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := operation(tc.a, tc.b)
			assertOutcome(t, got, err, tc.want, tc.wantErr)
		})
	}
}

// assertOutcome checks a result and error against what a case expects.
func assertOutcome(t *testing.T, got float64, err error, want float64, wantErr error) {
	t.Helper()

	if wantErr != nil {
		if !errors.Is(err, wantErr) {
			t.Fatalf("error = %v, want %v", err, wantErr)
		}
		if got != 0 {
			t.Errorf("result = %v alongside an error, want 0", got)
		}
		return
	}

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != want {
		t.Errorf("result = %v, want %v", got, want)
	}
	if got == 0 && math.Signbit(got) {
		t.Errorf("result is negative zero, want positive zero")
	}
}

func TestAdd(t *testing.T) {
	runBinary(t, Add, []binaryCase{
		{name: "positive integers", a: 2, b: 3, want: 5},
		{name: "negative integers", a: -2, b: -3, want: -5},
		{name: "mixed signs", a: 2, b: -3, want: -1},
		{name: "zeros", a: 0, b: 0, want: 0},
		{name: "identity", a: 7.5, b: 0, want: 7.5},
		{name: "decimals", a: 1.5, b: 2.25, want: 3.75},
		{name: "decimal noise is rounded away", a: 0.1, b: 0.2, want: 0.3},
		{name: "opposites cancel to zero", a: 0.1, b: -0.1, want: 0},
		{name: "large whole number stays exact", a: 9007199254740991, b: 1, want: 9007199254740992},
		{name: "largest number is returned unchanged", a: math.MaxFloat64, b: 0, want: math.MaxFloat64},
		{name: "overflow", a: 1e308, b: 1e308, wantErr: ErrResultTooLarge},
		{name: "negative overflow", a: -1e308, b: -1e308, wantErr: ErrResultTooLarge},
		{name: "not-a-number operand", a: nan, b: 1, wantErr: ErrUndefinedResult},
		{name: "infinite operand", a: inf, b: 1, wantErr: ErrResultTooLarge},
		{name: "opposite infinities", a: inf, b: negativeInf, wantErr: ErrUndefinedResult},
	})
}

func TestSubtract(t *testing.T) {
	runBinary(t, Subtract, []binaryCase{
		{name: "positive result", a: 5, b: 3, want: 2},
		{name: "negative result", a: 3, b: 5, want: -2},
		{name: "subtracting a negative", a: 2, b: -3, want: 5},
		{name: "zeros", a: 0, b: 0, want: 0},
		{name: "identity", a: 7.5, b: 0, want: 7.5},
		{name: "decimals", a: 2, b: 3.5, want: -1.5},
		{name: "decimal noise is rounded away", a: 0.3, b: 0.1, want: 0.2},
		{name: "negative decimal result", a: 0.1, b: 0.4, want: -0.3},
		{name: "a number minus itself is zero", a: 0.1, b: 0.1, want: 0},
		{name: "overflow", a: 1e308, b: -1e308, wantErr: ErrResultTooLarge},
		{name: "negative overflow", a: -1e308, b: 1e308, wantErr: ErrResultTooLarge},
		{name: "not-a-number operand", a: 1, b: nan, wantErr: ErrUndefinedResult},
		{name: "infinity minus infinity", a: inf, b: inf, wantErr: ErrUndefinedResult},
	})
}

func TestMultiply(t *testing.T) {
	runBinary(t, Multiply, []binaryCase{
		{name: "positive numbers", a: 4, b: 2.5, want: 10},
		{name: "one negative", a: -4, b: 2.5, want: -10},
		{name: "two negatives", a: -4, b: -2.5, want: 10},
		{name: "by one", a: 7.5, b: 1, want: 7.5},
		{name: "by zero", a: 5, b: 0, want: 0},
		{name: "zero by a number", a: 0, b: 5, want: 0},
		{name: "negative by zero is positive zero", a: -1, b: 0, want: 0},
		{name: "decimal noise is rounded away", a: 0.07, b: 100, want: 7},
		{name: "decimal noise in a decimal result", a: 1.1, b: 1.1, want: 1.21},
		{name: "tiny but representable", a: 1e-160, b: 1e-160, want: 1e-320},
		{name: "overflow", a: 1e200, b: 1e200, wantErr: ErrResultTooLarge},
		{name: "negative overflow", a: -1e200, b: 1e200, wantErr: ErrResultTooLarge},
		{name: "underflow", a: 1e-200, b: 1e-200, wantErr: ErrResultTooSmall},
		{name: "negative underflow", a: -1e-200, b: 1e-200, wantErr: ErrResultTooSmall},
		{name: "not-a-number operand", a: nan, b: 2, wantErr: ErrUndefinedResult},
		{name: "zero by infinity", a: 0, b: inf, wantErr: ErrUndefinedResult},
	})
}

func TestDivide(t *testing.T) {
	runBinary(t, Divide, []binaryCase{
		{name: "exact", a: 6, b: 3, want: 2},
		{name: "decimal result", a: 7, b: 2, want: 3.5},
		{name: "negative dividend", a: -6, b: 3, want: -2},
		{name: "negative divisor", a: 6, b: -3, want: -2},
		{name: "two negatives", a: -6, b: -3, want: 2},
		{name: "by one", a: 7.5, b: 1, want: 7.5},
		{name: "zero divided by a number", a: 0, b: 5, want: 0},
		{name: "zero divided by a negative is positive zero", a: 0, b: -5, want: 0},
		{name: "repeating decimal is rounded", a: 1, b: 3, want: 0.333333333333333},
		{name: "repeating decimal rounds up", a: 2, b: 3, want: 0.666666666666667},
		{name: "by zero", a: 1, b: 0, wantErr: ErrDivisionByZero},
		{name: "negative by zero", a: -1, b: 0, wantErr: ErrDivisionByZero},
		{name: "zero by zero", a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "by negative zero", a: 1, b: negativeZero, wantErr: ErrDivisionByZero},
		{name: "overflow", a: 1e308, b: 1e-10, wantErr: ErrResultTooLarge},
		{name: "underflow", a: 1e-300, b: 1e300, wantErr: ErrResultTooSmall},
		{name: "not-a-number operand", a: nan, b: 2, wantErr: ErrUndefinedResult},
		{name: "infinity by infinity", a: inf, b: inf, wantErr: ErrUndefinedResult},
	})
}

func TestPower(t *testing.T) {
	runBinary(t, Power, []binaryCase{
		{name: "positive exponent", a: 2, b: 10, want: 1024},
		{name: "exponent one", a: 7.5, b: 1, want: 7.5},
		{name: "exponent zero", a: 5, b: 0, want: 1},
		{name: "zero to the zero", a: 0, b: 0, want: 1},
		{name: "zero to a positive power", a: 0, b: 5, want: 0},
		{name: "negative exponent", a: 2, b: -2, want: 0.25},
		{name: "fractional exponent", a: 9, b: 0.5, want: 3},
		{name: "irrational result is rounded", a: 2, b: 0.5, want: 1.4142135623731},
		{name: "negative base, odd exponent", a: -2, b: 3, want: -8},
		{name: "negative base, even exponent", a: -2, b: 2, want: 4},
		{name: "negative base, negative exponent", a: -2, b: -1, want: -0.5},
		{name: "large whole number stays exact", a: 2, b: 53, want: 9007199254740992},
		{name: "zero to a negative power", a: 0, b: -1, wantErr: ErrDivisionByZero},
		{name: "zero to a negative fractional power", a: 0, b: -0.5, wantErr: ErrDivisionByZero},
		{name: "negative base, fractional exponent", a: -8, b: 0.5, wantErr: ErrUndefinedResult},
		{name: "negative base, one third", a: -8, b: 1.0 / 3, wantErr: ErrUndefinedResult},
		{name: "overflow", a: 10, b: 1000, wantErr: ErrResultTooLarge},
		{name: "negative overflow", a: -10, b: 1001, wantErr: ErrResultTooLarge},
		{name: "underflow", a: 10, b: -1000, wantErr: ErrResultTooSmall},
		{name: "not-a-number base", a: nan, b: 2, wantErr: ErrUndefinedResult},
	})
}

func TestPercentage(t *testing.T) {
	runBinary(t, Percentage, []binaryCase{
		{name: "percent of a number", a: 200, b: 15, want: 30},
		{name: "fractional percent", a: 80, b: 12.5, want: 10},
		{name: "one hundred percent", a: 42.5, b: 100, want: 42.5},
		{name: "more than one hundred percent", a: 200, b: 150, want: 300},
		{name: "zero percent", a: 50, b: 0, want: 0},
		{name: "percent of zero", a: 0, b: 5, want: 0},
		{name: "negative percent", a: 200, b: -15, want: -30},
		{name: "percent of a negative", a: -200, b: 15, want: -30},
		{name: "decimal noise is rounded away", a: 0.07, b: 7, want: 0.0049},
		{name: "intermediate product overflows, result fits", a: 1e308, b: 50, want: 5e307},
		{name: "overflow", a: 1e308, b: 1e5, wantErr: ErrResultTooLarge},
		{name: "underflow", a: 1e-300, b: 1e-30, wantErr: ErrResultTooSmall},
		{name: "not-a-number operand", a: nan, b: 5, wantErr: ErrUndefinedResult},
	})
}

func TestSqrt(t *testing.T) {
	cases := []struct {
		name    string
		value   float64
		want    float64
		wantErr error
	}{
		{name: "perfect square", value: 9, want: 3},
		{name: "one", value: 1, want: 1},
		{name: "zero", value: 0, want: 0},
		{name: "negative zero is positive zero", value: negativeZero, want: 0},
		{name: "decimal", value: 0.25, want: 0.5},
		{name: "large perfect square", value: 1e10, want: 1e5},
		{name: "irrational result is rounded", value: 2, want: 1.4142135623731},
		{name: "negative", value: -4, wantErr: ErrNegativeSquareRoot},
		{name: "tiny negative", value: -1e-300, wantErr: ErrNegativeSquareRoot},
		{name: "negative infinity", value: negativeInf, wantErr: ErrNegativeSquareRoot},
		{name: "not a number", value: nan, wantErr: ErrUndefinedResult},
		{name: "infinity", value: inf, wantErr: ErrResultTooLarge},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := Sqrt(tc.value)
			assertOutcome(t, got, err, tc.want, tc.wantErr)
		})
	}
}

// TestResultsAreAlwaysValidNumbers feeds every operation every pairing of
// awkward operands and checks the one promise the package makes: a call
// either fails, or returns a finite number that is not negative zero.
func TestResultsAreAlwaysValidNumbers(t *testing.T) {
	operands := []float64{
		0, negativeZero, 1, -1, 0.5, -0.5, 2, -2, 100,
		math.MaxFloat64, -math.MaxFloat64,
		math.SmallestNonzeroFloat64, -math.SmallestNonzeroFloat64,
		nan, inf, negativeInf,
	}

	assertValid := func(t *testing.T, got float64, err error) {
		t.Helper()
		if err != nil {
			if got != 0 {
				t.Errorf("result = %v alongside error %v, want 0", got, err)
			}
			return
		}
		if math.IsNaN(got) || math.IsInf(got, 0) {
			t.Errorf("result = %v without an error", got)
		}
		if got == 0 && math.Signbit(got) {
			t.Errorf("result is negative zero")
		}
	}

	binaryOperations := map[string]func(a, b float64) (float64, error){
		"Add":        Add,
		"Subtract":   Subtract,
		"Multiply":   Multiply,
		"Divide":     Divide,
		"Power":      Power,
		"Percentage": Percentage,
	}

	for name, operation := range binaryOperations {
		t.Run(name, func(t *testing.T) {
			for _, a := range operands {
				for _, b := range operands {
					got, err := operation(a, b)
					assertValid(t, got, err)
					if t.Failed() {
						t.Logf("operands: %v, %v", a, b)
						return
					}
				}
			}
		})
	}

	t.Run("Sqrt", func(t *testing.T) {
		for _, value := range operands {
			got, err := Sqrt(value)
			assertValid(t, got, err)
			if t.Failed() {
				t.Logf("operand: %v", value)
				return
			}
		}
	})
}
