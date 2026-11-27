.PHONY: install test audit lint

install:
	cd backend && npm ci

test:
	cd backend && npm test

# Dependency scanning: fail on high/critical advisories in either package.
audit:
	cd backend && npm audit --audit-level=high
	cd frontend && npm audit --audit-level=high

# Lint both packages (blocking: warnings from untyped discord.js objects are allowed).
lint:
	cd backend && npm run lint
	cd frontend && npm run lint
