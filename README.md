# calculatorassignment

A full-stack calculator: a React + TypeScript frontend and a Go backend that talk over a REST API.

## What it does

The application is a calculator form in the browser. You choose one of seven operations, enter the numbers, and press **Calculate**; the result appears under the form.

| Operation      | Inputs            | Shown as          |
| -------------- | ----------------- | ----------------- |
| Addition       | two numbers       | `2 + 3 = 5`       |
| Subtraction    | two numbers       | `5 − 8 = -3`      |
| Multiplication | two numbers       | `4 × 2.5 = 10`    |
| Division       | dividend, divisor | `7 ÷ 2 = 3.5`     |
| Exponentiation | base, exponent    | `2 ^ 10 = 1024`   |
| Square root    | one number        | `√9 = 3`          |
| Percentage     | number, percent   | `15% of 200 = 30` |

Every calculation is performed by the backend. The frontend does no arithmetic: it checks that what you typed is a number, sends it, and shows the answer or an error message.

## Technologies

| Part           | Technology                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------ |
| Backend        | Go 1.27, standard library only (`net/http`, `encoding/json`); no third-party modules             |
| Backend tests  | Go's `testing` and `net/http/httptest` packages, `go tool cover` for coverage                    |
| Frontend       | React 19, TypeScript 7, Vite 8; React is the only runtime dependency                             |
| Frontend tests | Vitest 5 with Testing Library and jsdom; coverage by `@vitest/coverage-v8`                       |
| Linting        | Oxlint (frontend), `go vet` and `gofmt` (backend)                                                |
| Containers     | Docker and Docker Compose; the frontend image serves the built site with nginx                   |

## Project structure

```
backend/                       Go REST API
  main.go                      Reads configuration and starts the server
  internal/calculator/         Calculation logic; knows nothing about HTTP
  internal/api/                Routes, request validation, JSON responses, CORS
  coverage.out, coverage.html  Test coverage report
  Dockerfile
frontend/                      React + TypeScript app (Vite)
  src/api.ts                   All communication with the backend
  src/operations.ts            The seven operations: labels, inputs, request shape
  src/numberInput.ts           Reading and validating what the user typed
  src/errorMessages.ts         Error code -> message shown to the user
  src/components/              UI components; they call api.ts and never build requests themselves
  src/test/                    Test setup and the fetch replacement used by the tests
  coverage/                    Test coverage report (open index.html)
  Dockerfile
docker-compose.yml             Runs both applications together in Docker
PROMPTS.md                     The prompts used while developing the application
```

Test files sit next to the code they test (`*_test.go`, `*.test.ts`, `*.test.tsx`).

The two applications are independent: each has its own dependencies, its own `Dockerfile`, and can be started on its own.

## Setup

These steps take a computer with nothing installed to the point where the application can be started. There are two ways to run the application, and each needs different tools. Install only the tools of the way you choose.

| Way to run it  | Tools to install                                                  |
| -------------- | ----------------------------------------------------------------- |
| With Docker    | Git, Docker with Docker Compose                                   |
| Without Docker | Git, Go 1.27.5 or newer, Node.js 26 or 24.15 and newer (with npm) |

The steps are: install the tools, check them, get the code, install the frontend's dependencies, and check that everything works.

### Step 1: Install the tools

Follow the part for your operating system.

#### macOS

Open the **Terminal** app. The tools are installed with [Homebrew](https://brew.sh). If `brew --version` does not print a version, install Homebrew first, and at the end run the commands it prints under "Next steps":

```sh
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

To run the application without Docker:

```sh
brew install git go node
```

To run it with Docker, install Git and Docker Desktop, then start Docker Desktop and wait until it reports that it is running:

```sh
brew install git
brew install --cask docker-desktop
open -a Docker
```

#### Linux

Open a terminal. First install Git and the tools used by the commands below.

On Debian and Ubuntu:

```sh
sudo apt-get update
sudo apt-get install -y git curl ca-certificates tar gzip libatomic1
```

On Fedora:

```sh
sudo dnf install -y git curl ca-certificates tar gzip libatomic
```

To run the application without Docker, install Go from the official archive. The first line picks the archive for your processor:

```sh
ARCH=$(uname -m | sed 's/x86_64/amd64/; s/aarch64/arm64/')
curl -fsSLO "https://go.dev/dl/go1.27.5.linux-$ARCH.tar.gz"
sudo rm -rf /usr/local/go
sudo tar -C /usr/local -xzf "go1.27.5.linux-$ARCH.tar.gz"
echo 'export PATH=$PATH:/usr/local/go/bin' >> ~/.bashrc
source ~/.bashrc
```

The last two lines add Go to the `PATH` of this terminal and of every terminal opened later. `~/.bashrc` is the startup file of the bash shell; if you use another shell, add the `export` line to that shell's startup file instead.

Then install Node.js with nvm, the Node.js version manager:

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
source ~/.nvm/nvm.sh
nvm install 26
```

To run it with Docker, install Docker Engine (which includes Docker Compose) with Docker's installation script, start it, and allow your user to use it:

```sh
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

Log out and back in so that the last command takes effect. Docker describes this script as meant for development machines; the other ways to install Docker Engine are in [Docker's documentation](https://docs.docker.com/engine/install/).

#### Windows

Windows 10 (version 1809 or later) and Windows 11 include the `winget` package manager. Open **PowerShell** from the Start menu.

To run the application without Docker:

```powershell
winget install --id Git.Git -e
winget install --id GoLang.Go -e
winget install --id OpenJS.NodeJS.LTS -e
```

To run it with Docker, install Git and Docker Desktop. Docker Desktop uses WSL 2, which is installed by the first command; run that command in a PowerShell opened with "Run as administrator", and restart the computer if it asks:

```powershell
wsl --install
winget install --id Git.Git -e
winget install --id Docker.DockerDesktop -e
```

Then start **Docker Desktop** from the Start menu and wait until it reports that it is running. Docker Desktop's requirements for Windows are listed in [Docker's documentation](https://docs.docker.com/desktop/setup/install/windows-install/).

Close PowerShell when the installations finish. **From here on, run every command of this README in Git Bash**, which was installed together with Git (open it from the Start menu). The commands in this README are written for a Unix-style shell, and Git Bash is one.

### Step 2: Check the tools

Open a new terminal, so that it sees the newly installed tools, and check each tool you installed:

```sh
git --version
go version
node --version
npm --version
```

`go version` must print `go1.27.5` or newer, and `node --version` must print `v26` (or `v24.15` and newer). For example, on Linux:

```
go version go1.27.5 linux/arm64
v26.15.1
```

For the Docker way:

```sh
docker --version
docker compose version
docker info
```

`docker info` ends with an error if Docker is not running; start Docker and try again.

### Step 3: Get the code

```sh
git clone https://github.com/ahmetburakagca/calculatorassignment.git
cd calculatorassignment
```

All the commands in the rest of this README start from this folder, the repository root.

For the Docker way, setup ends here: continue with [Running the complete application with Docker](#running-the-complete-application-with-docker).

### Step 4: Install the frontend's dependencies

```sh
cd frontend
npm install
cd ..
```

This downloads the packages listed in `frontend/package.json` into `frontend/node_modules/`. The backend has nothing to download: apart from Go itself it uses only Go's standard library.

### Step 5: Check that the setup works

Run both test suites. Neither needs a running server.

```sh
cd backend
go test ./...
cd ../frontend
npm test
cd ..
```

The setup is complete when `go test` prints three lines that start with `ok` and the last lines of `npm test` include:

```
 Test Files  9 passed (9)
      Tests  216 passed (216)
```

Continue with [Running the applications independently](#running-the-applications-independently).

## Running the complete application with Docker

From the repository root:

```sh
docker compose up --build
```

This builds both images and starts both services. Open http://localhost:5173.

| Service    | Address               | What runs in the container                                  |
| ---------- | --------------------- | ----------------------------------------------------------- |
| `frontend` | http://localhost:5173 | nginx serving the production build of the React app         |
| `backend`  | http://localhost:8080 | The Go server, as a single binary, as an unprivileged user  |

`docker compose up --build -d` runs them in the background; `docker compose down` stops and removes them. The frontend starts once the backend answers its health check.

The page runs in your browser, so it calls the backend through the port published on your machine, exactly as it does outside Docker; nothing is proxied through the frontend container. Two values in `docker-compose.yml` therefore have to agree with the published ports:

- `VITE_API_BASE_URL` (a build argument of the frontend image): the address of the backend as the browser sees it. It is compiled into the page, so changing it needs a rebuild.
- `CORS_ALLOWED_ORIGIN` (an environment variable of the backend): the address the page is opened at.

The containers use the same ports as the development servers below, so do not run both at the same time.

## Running the applications independently

### Backend

```sh
cd backend
go run .
```

Listens on http://localhost:8080. It can be used on its own with any HTTP client; see the [REST API](#rest-api) section.

| Environment variable  | Default                 | Purpose                                       |
| --------------------- | ----------------------- | --------------------------------------------- |
| `PORT`                | `8080`                  | Port the API listens on                       |
| `CORS_ALLOWED_ORIGIN` | `http://localhost:5173` | Browser origin allowed to call the API (CORS) |

### Frontend

```sh
cd frontend
npm run dev
```

Serves on http://localhost:5173. The page loads without the backend, but a calculation then ends with "Couldn't reach the calculator service"; start the backend as well to calculate.

| Environment variable | Default                 | Purpose                 |
| -------------------- | ----------------------- | ----------------------- |
| `VITE_API_BASE_URL`  | `http://localhost:8080` | Base URL of the backend |

`VITE_API_BASE_URL` is read when the frontend is started or built, not while it runs. Set it in `frontend/.env.local` or on the command line (`VITE_API_BASE_URL=http://localhost:8081 npm run dev`).

Other scripts:

| Script            | What it does                                                    |
| ----------------- | --------------------------------------------------------------- |
| `npm run build`   | Type-checks and writes the production build to `frontend/dist/` |
| `npm run preview` | Serves that build on http://localhost:4173                      |
| `npm run lint`    | Runs Oxlint                                                     |

### If you change a port

The frontend calls the backend directly, from the browser, at `VITE_API_BASE_URL`. Because the two are served from different origins, the backend answers with CORS headers, and only for the one origin set in `CORS_ALLOWED_ORIGIN`. So whenever the page is opened at an address other than `http://localhost:5173`, start the backend for that address. For example, `npm run preview` serves on port 4173:

```sh
cd backend
CORS_ALLOWED_ORIGIN=http://localhost:4173 go run .
```

## Using the calculator

- Choose an operation, enter the numbers, and press **Calculate** (or Enter). The input labels follow the operation; square root has a single input.
- Both `3.5` and `3,5` are accepted, as are exponent notation (`1e3`) and the digits of other scripts (for example Arabic-Indic `٣٫٥`). Thousands separators are not supported.
- The ± button next to an input changes its sign.
- An input that is empty, is not a number, or is a number too large or too small to be represented is reported under the input, and no request is sent.
- A calculation the backend refuses (division by zero, square root of a negative number, a result out of range) is shown as a message in place of the result. So is a failed request: backend unreachable, no answer within 10 seconds, or an unexpected response.
- The layout adapts down to 320px-wide screens and follows the system light/dark setting.

## REST API

Base URL: `http://localhost:8080`

| Method | Path              | Request body           | Result                   |
| ------ | ----------------- | ---------------------- | ------------------------ |
| POST   | `/api/add`        | `{"a": 2, "b": 3}`     | `a + b`                  |
| POST   | `/api/subtract`   | `{"a": 5, "b": 8}`     | `a - b`                  |
| POST   | `/api/multiply`   | `{"a": 4, "b": 2.5}`   | `a * b`                  |
| POST   | `/api/divide`     | `{"a": 7, "b": 2}`     | `a / b`                  |
| POST   | `/api/power`      | `{"a": 2, "b": 10}`    | `a` raised to `b`        |
| POST   | `/api/sqrt`       | `{"value": 9}`         | square root of `value`   |
| POST   | `/api/percentage` | `{"a": 200, "b": 15}`  | `b` percent of `a`       |
| GET    | `/api/health`     | none                   | whether the server is up |

The calculation endpoints take a JSON object whose fields are JSON numbers. A successful calculation answers `200` with `{"result": <number>}`. Anything else answers with an error status and `{"error": {"code": "...", "message": "..."}}`; see [Errors](#errors). All responses are `application/json`.

The responses below are what the server returns for the request above them.

### POST /api/add

```sh
curl -X POST http://localhost:8080/api/add \
  -H 'Content-Type: application/json' \
  -d '{"a": 2, "b": 3}'
```

```json
{"result":5}
```

### POST /api/subtract

```sh
curl -X POST http://localhost:8080/api/subtract \
  -H 'Content-Type: application/json' \
  -d '{"a": 5, "b": 8}'
```

```json
{"result":-3}
```

### POST /api/multiply

```sh
curl -X POST http://localhost:8080/api/multiply \
  -H 'Content-Type: application/json' \
  -d '{"a": 4, "b": 2.5}'
```

```json
{"result":10}
```

### POST /api/divide

`a` is the dividend and `b` the divisor.

```sh
curl -X POST http://localhost:8080/api/divide \
  -H 'Content-Type: application/json' \
  -d '{"a": 7, "b": 2}'
```

```json
{"result":3.5}
```

### POST /api/power

`a` is the base and `b` the exponent.

```sh
curl -X POST http://localhost:8080/api/power \
  -H 'Content-Type: application/json' \
  -d '{"a": 2, "b": 10}'
```

```json
{"result":1024}
```

### POST /api/sqrt

The only endpoint with a single field, `value`.

```sh
curl -X POST http://localhost:8080/api/sqrt \
  -H 'Content-Type: application/json' \
  -d '{"value": 9}'
```

```json
{"result":3}
```

### POST /api/percentage

`a` is the number and `b` the percent: the result is `b` percent of `a`. See [how percentage is interpreted](#percentage-b-percent-of-a).

```sh
curl -X POST http://localhost:8080/api/percentage \
  -H 'Content-Type: application/json' \
  -d '{"a": 200, "b": 15}'
```

```json
{"result":30}
```

### GET /api/health

```sh
curl http://localhost:8080/api/health
```

```json
{"status":"ok"}
```

### Errors

Every error, including an unknown path or a wrong method, has the same shape:

```json
{"error":{"code":"division_by_zero","message":"division by zero is not allowed"}}
```

`code` is stable and meant for programs; `message` is meant for people.

| Status | Code                   | When                                                                       |
| ------ | ---------------------- | -------------------------------------------------------------------------- |
| 400    | `invalid_body`         | Body could not be read                                                     |
| 400    | `invalid_json`         | Body is empty, is not valid JSON, or is not a JSON object                  |
| 400    | `missing_field`        | A required field is absent or `null`                                       |
| 400    | `invalid_field`        | A field is not a number, or is a number too large or too small to be read  |
| 404    | `not_found`            | No such endpoint                                                           |
| 405    | `method_not_allowed`   | Wrong HTTP method for the endpoint (the `Allow` header names the right one) |
| 413    | `request_too_large`    | Body is larger than 1 MB (1,048,576 bytes)                                 |
| 422    | `division_by_zero`     | Dividing by zero, or raising zero to a negative power                      |
| 422    | `negative_square_root` | Square root of a negative number                                           |
| 422    | `undefined_result`     | The result is not a real number (negative base with a fractional exponent) |
| 422    | `result_out_of_range`  | The result is too large, or non-zero but too small, to be represented      |
| 500    | `internal_error`       | The calculation failed unexpectedly                                        |

400 means the request itself is malformed; 422 means the request was well formed but the calculation has no valid answer.

Example requests and the responses they get:

| Request                                       | Status | Response                                                                                                      |
| --------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| `POST /api/divide` `{"a": 1, "b": 0}`         | 422    | `{"error":{"code":"division_by_zero","message":"division by zero is not allowed"}}`                           |
| `POST /api/power` `{"a": 0, "b": -1}`         | 422    | `{"error":{"code":"division_by_zero","message":"division by zero is not allowed"}}`                           |
| `POST /api/sqrt` `{"value": -4}`              | 422    | `{"error":{"code":"negative_square_root","message":"square root of a negative number is not a real number"}}` |
| `POST /api/power` `{"a": -8, "b": 0.5}`       | 422    | `{"error":{"code":"undefined_result","message":"the result is not a real number"}}`                           |
| `POST /api/add` `{"a": 1e308, "b": 1e308}`    | 422    | `{"error":{"code":"result_out_of_range","message":"the result is too large to be represented"}}`              |
| `POST /api/multiply` `{"a": 1e-200, "b": 1e-200}` | 422 | `{"error":{"code":"result_out_of_range","message":"the result is too small to be represented"}}`             |
| `POST /api/add` with no body                  | 400    | `{"error":{"code":"invalid_json","message":"request body is empty; send a JSON object"}}`                     |
| `POST /api/add` `{"a": 2,`                    | 400    | `{"error":{"code":"invalid_json","message":"request body is not valid JSON"}}`                                |
| `POST /api/add` `[2, 3]`                      | 400    | `{"error":{"code":"invalid_json","message":"request body must be a JSON object"}}`                            |
| `POST /api/add` `{"a": 2}`                    | 400    | `{"error":{"code":"missing_field","message":"field \"b\" is required and must be a number"}}`                 |
| `POST /api/add` `{"a": "2", "b": 3}`          | 400    | `{"error":{"code":"invalid_field","message":"field \"a\" must be a number"}}`                                 |
| `POST /api/add` `{"a": 1e999, "b": 1}`        | 400    | `{"error":{"code":"invalid_field","message":"field \"a\" is outside the supported numeric range"}}`           |
| `POST /api/add` `{"a": 1e-400, "b": 1}`       | 400    | `{"error":{"code":"invalid_field","message":"field \"a\" is outside the supported numeric range"}}`           |
| `GET /api/add`                                | 405    | `{"error":{"code":"method_not_allowed","message":"this endpoint only accepts POST"}}`                         |
| `POST /api/modulo` `{"a": 1, "b": 2}`         | 404    | `{"error":{"code":"not_found","message":"no such endpoint"}}`                                                 |

## Design decisions and assumptions

### Percentage: `b` percent of `a`

"Percentage" can mean several things. This application uses one: **the percentage operation returns `b` percent of `a`**, that is `a × b ÷ 100`.

- `{"a": 200, "b": 15}` is "15% of 200" and returns `30`.
- In the interface the first input is labelled **Number** and the second **Percent**, and the result is shown as `15% of 200 = 30`.
- The percent is not limited to 0–100: `{"a": 80, "b": 250}` returns `200`, and `{"a": 50, "b": -10}` returns `-5`.
- It is not "what percent is `a` of `b`", and it does not add or subtract the percentage from the number.

### API

- **One endpoint per operation, `POST` with a JSON body.** The path names the operation and the body carries only the operands: `a` and `b` for the operations on two numbers, `value` for the square root.
- **Operands must be JSON numbers.** A number in quotes (`"2"`) is rejected as `invalid_field` rather than converted. A field set to `null` counts as missing.
- **Fields the endpoint does not use are ignored**, and the `Content-Type` header of the request is not checked.
- **400 and 422 are kept apart**, so a client can tell a malformed request from a well-formed request whose calculation has no answer.
- **Every error has the same JSON shape**, including `404`, `405` and `413`, so a client needs one way to read errors.
- **The backend keeps no state.** Nothing is stored between requests; there is no history and no login.

### Numbers

- **Numbers are 64-bit floating point values**, in requests and in results.
- **Results are rounded to 15 significant digits**, the precision a 64-bit float holds reliably. `0.1 + 0.2` is `0.3` rather than `0.30000000000000004`, and `1 ÷ 3` is `0.333333333333333`. Whole-number results are returned exactly, however large: `2` to the power `53` is `9007199254740992`.
- **A result is always a real, finite number, or an error.** The API never returns `NaN` or `Infinity`:
  - a result too large to represent is `result_out_of_range`;
  - a result that is not zero but too close to zero to represent is also `result_out_of_range`, rather than a silent `0` (`1e-200 × 1e-200`);
  - the square root of a negative number is `negative_square_root`, and a negative base with a fractional exponent is `undefined_result`: there are no complex numbers.
- **Zero to the power zero is `1`**, and zero to a negative power is `division_by_zero`.
- **A number that cannot be read is an error, on both layers.** A number written too large (`1e999`) or written as non-zero but too small to represent (`1e-400`) is refused instead of being read as infinity or as zero: the interface reports it under the input, and the API answers `400 invalid_field`.

### Backend

- **Calculation logic is separate from HTTP.** `internal/calculator` takes numbers and returns a number or an error and imports nothing related to HTTP; `internal/api` decodes and validates requests, calls it, and turns its errors into status codes. Each can be tested without the other.
- **Standard library only.** Routing, JSON and CORS need nothing more at this size, so the Go module has no dependencies.
- **Request bodies are limited to 1 MB.**

### Frontend

- **All calculations are performed by the backend.** The frontend contains no arithmetic.
- **The frontend validates only the format** of what was typed. Mathematical rules (division by zero, negative square root, out-of-range results) live in one place, the backend, and its answer is shown as a message.
- **A form rather than a keypad.** Operations are chosen by name and numbers are typed into labelled inputs. The inputs ask phones for a decimal keyboard.
- **Comma and full stop are both decimal separators**, so that `3,5` works for people who write decimals that way. The consequence is that thousands separators are not supported: `1,000` is read as one, and `1.000,5` is rejected.
- **Error messages are the frontend's own.** It recognises the backend's error codes and shows its own sentence for each (`division_by_zero` → "You can't divide by zero."). For a code it does not know, it shows the backend's message.
- **Requests time out after 10 seconds.** While a request is in flight the button is disabled; changing the operation discards the answer to a request that is still in flight.
- **UI and API communication are separate.** Components call `calculate()` in `src/api.ts`; only that file knows URLs, request bodies and response shapes.

### How the two are connected

- **The browser calls the backend directly, and the backend allows it with CORS**, rather than the frontend server proxying requests. The backend sends CORS headers for exactly one origin, `CORS_ALLOWED_ORIGIN`.
- **Default addresses are `http://localhost:5173` (frontend) and `http://localhost:8080` (backend)**, in development and in Docker alike.
- **The backend's address is compiled into the frontend** (`VITE_API_BASE_URL`), so in Docker it is a build argument, and it must be an address the browser can reach, not a name on the Docker network.

## Tests and coverage

### Backend

```sh
cd backend
go test ./...
```

The tests use only the standard library and do not start a server or open a port: the HTTP layer is exercised in memory.

| Test file                                | What it covers                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `internal/calculator/calculator_test.go` | The seven operations: normal results, rounding, division by zero, overflow, underflow, invalid operands |
| `internal/api/api_test.go`               | Every endpoint: results, request validation, error codes and statuses, routing, CORS                    |
| `main_test.go`                           | Reading configuration from environment variables                                                        |

Coverage report:

```sh
cd backend
go test ./... -coverprofile=coverage.out
go tool cover -func=coverage.out                    # per-function summary in the terminal
go tool cover -html=coverage.out -o coverage.html   # line-by-line report; open coverage.html in a browser
```

### Frontend

```sh
cd frontend
npm test                 # run the test suite once
npm run test:coverage    # run it, print the coverage table and write the report
```

The tests run with Vitest and Testing Library in a simulated browser (jsdom). They need neither the backend nor the dev server: `fetch` is replaced in each test, so every request the app sends can be inspected and every kind of response can be played back.

| Test file                                       | What it covers                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/numberInput.test.ts`                       | Which typed inputs are accepted as numbers and which message each invalid input gets                                     |
| `src/api.test.ts`                               | The request sent for each operation; results, backend errors, unusable responses, network failure, timeout, cancellation |
| `src/operations.test.ts`                        | Labels, inputs, request shape and displayed expression of the seven operations                                           |
| `src/errorMessages.test.ts`                     | The message shown for each error code                                                                                    |
| `src/components/Calculator.test.tsx`            | The whole form as a user drives it: validation, requests, results, backend errors, failed requests, loading              |
| `src/components/*.test.tsx`, `src/App.test.tsx` | The individual components                                                                                                |

### Coverage results

Results of the current code. All tests pass in both layers.

**Backend**: 29 test functions, 379 cases including sub-tests. Statement coverage:

| Package               | Coverage  |
| --------------------- | --------- |
| `internal/api`        | 100.0%    |
| `internal/calculator` | 97.4%     |
| `main` (`main.go`)    | 37.5%     |
| **Total**             | **96.1%** |

Not covered: `main()`, which only starts the server, and one fallback branch in the rounding helper of `internal/calculator`.

**Frontend**: 9 test files, 216 tests.

| Metric     | Coverage             |
| ---------- | -------------------- |
| Statements | 98.54% (135 of 137)  |
| Branches   | 100% (66 of 66)      |
| Functions  | 100% (42 of 42)      |
| Lines      | 98.47% (129 of 131)  |

Not covered: `src/main.tsx`, the entry file that mounts the app in the page. Every other source file is fully covered.

### Where the coverage reports are

| Layer    | File                           | What it is                                                   |
| -------- | ------------------------------ | ------------------------------------------------------------ |
| Backend  | `backend/coverage.out`         | Raw coverage profile, input for `go tool cover`              |
| Backend  | `backend/coverage.html`        | Line-by-line report; open in a browser                       |
| Frontend | `frontend/coverage/index.html` | Line-by-line report, one page per source file; open in a browser |

These files are part of the repository, so the reports can be opened straight after cloning. They were generated from the current code with the commands above; running those commands again replaces them.

## Development prompts

The prompts used while developing this application are collected in [PROMPTS.md](PROMPTS.md), at the repository root.
