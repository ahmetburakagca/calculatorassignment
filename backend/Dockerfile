# Build the server as a single static binary.
FROM golang:1.27-alpine AS build
WORKDIR /src

# Dependencies first, so this layer is reused until go.mod changes.
COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/backend .

# The runtime image holds only the binary.
FROM alpine:3.23
COPY --from=build /out/backend /usr/local/bin/backend

USER nobody
EXPOSE 8080
ENTRYPOINT ["backend"]
