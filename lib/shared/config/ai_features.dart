/// Enable optional AI-assisted workflows; production behavior is unchanged by default.
const aiflowAiEnabled = bool.fromEnvironment(
  'AIFLOW_AI_ENABLED',
  defaultValue: true,
);

// The D1 gateway supports text assistance only. Other legacy AI routes keep
// their separate switch so they cannot be exposed by a Modal release.
const modalTextEnabled = bool.fromEnvironment('AIFLOW_MODAL_TEXT');
const tutorEnabled = aiflowAiEnabled || modalTextEnabled;
