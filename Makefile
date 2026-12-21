.DEFAULT_GOAL := help

.PHONY: help start setup web demo docs site test media storybook storybook-check design-check
storybook:
	@npm run storybook
design-check:
	@npm run design-check
storybook-check:
	@npm run storybook:check
help:
	@npm run --silent help
start:
	@npm run --silent start:web
setup web docs test media:
	@npm run $@
demo:
	@npm run demo:pages
site:
	@npm run preview:site
