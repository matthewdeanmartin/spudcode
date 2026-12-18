.PHONY: help start setup web cli workspace terminal demo docs site test docker media storybook storybook-check design-check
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
setup web cli docs test media:
	@npm run $@
workspace:
	@npm run web:workspace
terminal:
	@npm run cli:workspace
demo:
	@npm run demo:pages
site:
	@npm run preview:site
docker:
	@npm run test:docker
