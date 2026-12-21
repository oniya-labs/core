# Multi-stage Dockerfile for Oniya Core (static Go binary, zero runtime deps)
FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY cmd ./cmd
COPY internal ./internal
COPY embed ./embed
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /oniya ./cmd/oniya

FROM scratch
COPY --from=build /oniya /oniya
COPY --from=build /src/docs /docs
WORKDIR /work
EXPOSE 8080
ENTRYPOINT ["/oniya"]
CMD ["help"]
