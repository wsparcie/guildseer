.PHONY: install test

install:
	cd backend && npm ci

test:
	cd backend && npm test
