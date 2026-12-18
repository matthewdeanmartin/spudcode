console.log(`SpudCode · run make TARGET or use npm directly

  start       npm run start:web      Open a browser workspace with minimal packages and find a model
  setup       npm run setup          Install locked app packages and build Docker images
  web         npm run web            Choose Docker, browser execution or edit only
              npm run web:browser    Run browser projects without Docker
              npm run web:docker     Open the installed Docker workspace directly
  cli         npm run cli            Start the sandbox terminal
  workspace   npm run web:workspace  Edit in your browser without Docker
  terminal    npm run cli:workspace  Edit in your terminal without Docker
  demo        npm run demo:pages     Preview the demo and guide
  docs        npm run docs           Edit the guide with live reload
  site        npm run preview:site   Serve an existing static build
  storybook   npm run storybook      Browse the app components and USWDS guidance
  design-check  npm run design-check  Check production component coverage, visuals and app routes
  storybook-check  npm run storybook:check  Build and check keyboard behavior and accessibility
  media       npm run media          Record walkthroughs and the CLI cast
  test        npm test               Run the offline test suite
  docker      npm run test:docker    Run container smoke tests`);
