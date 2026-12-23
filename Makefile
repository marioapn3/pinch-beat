.PHONY: install dev test build start

install:
	npm install

dev:
	npm run dev

test:
	npm test

build:
	npm run build

start: build
	npm start
