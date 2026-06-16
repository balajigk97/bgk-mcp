import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const sendMessageSchema = z.object({
  channel: z.string().describe("Slack channel ID or name"),
  text: z.string().describe("Message text (supports Slack markdown)"),
  threadTs: z.string().optional().describe("Thread timestamp to reply in a thread"),
});

const listChannelsSchema = z.object({
  limit: z.number().int().min(1).max(200).default(20).describe("Max channels to return"),
});

const searchMessagesSchema = z.object({
  query: z.string().describe("Search query"),
  count: z.number().int().min(1).max(100).default(10).describe("Number of results"),
});

type SendMessageParams = z.infer<typeof sendMessageSchema>;
type ListChannelsParams = z.infer<typeof listChannelsSchema>;
type SearchMessagesParams = z.infer<typeof searchMessagesSchema>;

function getSlackHeaders(): Record<string, string> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) throw new Error("SLACK_BOT_TOKEN not set");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

/**
 * Send a Slack message
 */
@Tool({
  id: "slack-send-message",
  name: "slackSendMessage",
  description: "Send a message to a Slack channel",
  category: "slack",
  parameters: sendMessageSchema,
  envVars: ["SLACK_BOT_TOKEN"],
})
class SlackSendMessageTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SendMessageParams): Promise<string> {
    const body: Record<string, string> = { channel: args.channel, text: args.text };
    if (args.threadTs) body.thread_ts = args.threadTs;

    const { data } = await axios.post("https://slack.com/api/chat.postMessage", body, {
      headers: getSlackHeaders(),
    });

    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
    return JSON.stringify({ ok: true, ts: data.ts, channel: data.channel });
  }
}

/**
 * List Slack channels
 */
@Tool({
  id: "slack-list-channels",
  name: "slackListChannels",
  description: "List Slack channels the bot has access to",
  category: "slack",
  parameters: listChannelsSchema,
  envVars: ["SLACK_BOT_TOKEN"],
})
class SlackListChannelsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListChannelsParams): Promise<string> {
    const { data } = await axios.get("https://slack.com/api/conversations.list", {
      headers: getSlackHeaders(),
      params: { limit: args.limit, types: "public_channel,private_channel" },
    });

    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
    const channels = data.channels.map((c: any) => ({
      id: c.id,
      name: c.name,
      topic: c.topic?.value,
      memberCount: c.num_members,
    }));
    return JSON.stringify(channels, null, 2);
  }
}

/**
 * Search Slack messages
 */
@Tool({
  id: "slack-search-messages",
  name: "slackSearchMessages",
  description: "Search for messages in Slack",
  category: "slack",
  parameters: searchMessagesSchema,
  envVars: ["SLACK_BOT_TOKEN"],
})
class SlackSearchMessagesTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SearchMessagesParams): Promise<string> {
    const { data } = await axios.get("https://slack.com/api/search.messages", {
      headers: getSlackHeaders(),
      params: { query: args.query, count: args.count },
    });

    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
    const messages = data.messages?.matches?.map((m: any) => ({
      text: m.text?.substring(0, 200),
      user: m.username,
      channel: m.channel?.name,
      ts: m.ts,
    }));
    return JSON.stringify({ total: data.messages?.total, messages }, null, 2);
  }
}

export { SlackListChannelsTool, SlackSearchMessagesTool, SlackSendMessageTool };

