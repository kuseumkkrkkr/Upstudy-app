/// Enable optional AI-assisted workflows; production behavior is unchanged by default.
const aiflowAiEnabled = bool.fromEnvironment(
  'AIFLOW_AI_ENABLED',
  defaultValue: true,
);
