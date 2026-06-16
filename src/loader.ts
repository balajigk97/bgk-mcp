/**
 * Auto-loader: imports all tool modules to trigger @Tool decorator registration.
 * This file must be imported before accessing the tool registry.
 */

// Core tools
import "./tools/agents/index.js";
import "./tools/code-helpers/index.js";
import "./tools/database/index.js";
import "./tools/file-ops/index.js";
import "./tools/web-search/index.js";

// Utility tools
import "./tools/location/index.js";
import "./tools/time/index.js";
import "./tools/weather/index.js";

// Web tools
import "./tools/webfetch/index.js";

// Integrations
import "./tools/datadog/index.js";
import "./tools/github/index.js";
import "./tools/jenkins/index.js";
import "./tools/launchdarkly/index.js";
import "./tools/newrelic/index.js";
import "./tools/pagerduty/index.js";
import "./tools/salesforce/index.js";
import "./tools/slack/index.js";
import "./tools/snowflake/index.js";
import "./tools/sonar/index.js";
import "./tools/splunk/index.js";

// Deployment & DevOps
import "./tools/octopus/index.js";
import "./tools/solarwinds/index.js";
import "./tools/swagger-hub/index.js";
import "./tools/veracode/index.js";

// Database
import "./tools/mysql/index.js";

// Knowledge & Productivity
import "./tools/knowledge-graph/index.js";
import "./tools/tasks/index.js";

