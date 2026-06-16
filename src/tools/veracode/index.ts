import axios from "axios";
import crypto from "crypto";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const listAppsSchema = z.object({
  limit: z.number().int().default(25).describe("Max apps to return"),
});

const getScanResultsSchema = z.object({
  appId: z.string().describe("Veracode application ID or GUID"),
  scanType: z.enum(["static", "dynamic", "sca"]).default("static").describe("Type of scan results"),
});

type ListAppsParams = z.infer<typeof listAppsSchema>;
type GetScanResultsParams = z.infer<typeof getScanResultsSchema>;

function getVeracodeAuth(method: string, path: string): string {
  const id = process.env.VERACODE_API_ID;
  const key = process.env.VERACODE_API_KEY;
  if (!id || !key) throw new Error("VERACODE_API_ID and VERACODE_API_KEY must be set");

  const nonce = crypto.randomBytes(16).toString("hex");
  const timestamp = Date.now().toString();
  const signingData = `id=${id}&host=analysiscenter.veracode.com&url=${path}&method=${method}`;
  const keyBytes = Buffer.from(key, "hex");

  const nonceHmac = crypto.createHmac("sha256", keyBytes).update(Buffer.from(nonce, "hex")).digest();
  const timestampHmac = crypto.createHmac("sha256", nonceHmac).update(timestamp).digest();
  const signingHmac = crypto.createHmac("sha256", timestampHmac).update("vcode_request_version_1").digest();
  const signature = crypto.createHmac("sha256", signingHmac).update(signingData).digest("hex");

  return `VERACODE-HMAC-SHA-256 id=${id},ts=${timestamp},nonce=${nonce},sig=${signature}`;
}

const BASE_URL = process.env.VERACODE_API_BASE_URL || "https://api.veracode.com";

/**
 * List Veracode applications
 */
@Tool({
  id: "veracode-list-apps",
  name: "veracodeListApps",
  description: "List applications registered in Veracode",
  category: "veracode",
  parameters: listAppsSchema,
  envVars: ["VERACODE_API_ID", "VERACODE_API_KEY"],
})
class VeracodeListAppsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListAppsParams): Promise<string> {
    const path = `/appsec/v1/applications?size=${args.limit}`;
    const { data } = await axios.get(`${BASE_URL}${path}`, {
      headers: { Authorization: getVeracodeAuth("GET", path) },
    });
    const apps = data._embedded?.applications?.map((a: any) => ({
      id: a.id,
      guid: a.guid,
      name: a.profile?.name,
      policy: a.profile?.policies?.[0]?.name,
      lastScan: a.last_completed_scan_date,
    }));
    return JSON.stringify({ total: data.page?.total_elements, apps }, null, 2);
  }
}

/**
 * Get scan results for a Veracode application
 */
@Tool({
  id: "veracode-get-scan",
  name: "veracodeGetScan",
  description: "Get scan results (findings) for a Veracode application",
  category: "veracode",
  parameters: getScanResultsSchema,
  envVars: ["VERACODE_API_ID", "VERACODE_API_KEY"],
})
class VeracodeGetScanTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetScanResultsParams): Promise<string> {
    const path = `/appsec/v2/applications/${args.appId}/findings?scan_type=${args.scanType}&size=25`;
    const { data } = await axios.get(`${BASE_URL}${path}`, {
      headers: { Authorization: getVeracodeAuth("GET", path) },
    });
    const findings = data._embedded?.findings?.map((f: any) => ({
      issueId: f.issue_id,
      severity: f.finding_details?.severity,
      cweId: f.finding_details?.cwe?.id,
      cweName: f.finding_details?.cwe?.name,
      sourcefile: f.finding_details?.file_name,
      lineNumber: f.finding_details?.file_line_number,
      status: f.finding_status?.status,
    }));
    return JSON.stringify({ total: data.page?.total_elements, findings }, null, 2);
  }
}

export { VeracodeGetScanTool, VeracodeListAppsTool };

