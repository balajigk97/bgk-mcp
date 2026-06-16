import { existsSync } from "fs";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { z } from "zod";
import { BGK_MCP_DIR } from "../../config.js";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

interface Task {
  id: string;
  title: string;
  status: "todo" | "in-progress" | "done";
  priority: "low" | "medium" | "high";
  createdAt: string;
  updatedAt: string;
  tags: string[];
  notes: string;
}

const TASKS_FILE = path.join(BGK_MCP_DIR, "tasks.json");

async function loadTasks(): Promise<Task[]> {
  try {
    if (!existsSync(TASKS_FILE)) return [];
    const data = await readFile(TASKS_FILE, "utf-8");
    return JSON.parse(data) as Task[];
  } catch {
    return [];
  }
}

async function saveTasks(tasks: Task[]): Promise<void> {
  const dir = path.dirname(TASKS_FILE);
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  await writeFile(TASKS_FILE, JSON.stringify(tasks, null, 2), "utf-8");
}

const createTaskSchema = z.object({
  title: z.string().describe("Task title"),
  priority: z.enum(["low", "medium", "high"]).default("medium").describe("Task priority"),
  tags: z.array(z.string()).optional().describe("Tags for categorization"),
  notes: z.string().optional().describe("Additional notes"),
});

const updateTaskSchema = z.object({
  id: z.string().describe("Task ID"),
  title: z.string().optional().describe("New title"),
  status: z.enum(["todo", "in-progress", "done"]).optional().describe("New status"),
  priority: z.enum(["low", "medium", "high"]).optional().describe("New priority"),
  tags: z.array(z.string()).optional().describe("New tags"),
  notes: z.string().optional().describe("New notes"),
});

const listTasksSchema = z.object({
  status: z.enum(["todo", "in-progress", "done"]).optional().describe("Filter by status"),
  priority: z.enum(["low", "medium", "high"]).optional().describe("Filter by priority"),
  tag: z.string().optional().describe("Filter by tag"),
});

const deleteTaskSchema = z.object({
  id: z.string().describe("Task ID to delete"),
});

type CreateTaskParams = z.infer<typeof createTaskSchema>;
type UpdateTaskParams = z.infer<typeof updateTaskSchema>;
type ListTasksParams = z.infer<typeof listTasksSchema>;
type DeleteTaskParams = z.infer<typeof deleteTaskSchema>;

/**
 * Create a new task
 */
@Tool({
  id: "tasks-create",
  name: "tasksCreate",
  description: "Create a new task in the local task list",
  category: "tasks",
  parameters: createTaskSchema,
  includeByDefault: true,
})
class TasksCreateTool implements ToolHandler {
  @CatchErrors()
  async execute(args: CreateTaskParams): Promise<string> {
    const tasks = await loadTasks();
    const task: Task = {
      id: `task_${Date.now()}`,
      title: args.title,
      status: "todo",
      priority: args.priority,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: args.tags || [],
      notes: args.notes || "",
    };
    tasks.push(task);
    await saveTasks(tasks);
    return JSON.stringify({ message: "Task created", task }, null, 2);
  }
}

/**
 * Update an existing task
 */
@Tool({
  id: "tasks-update",
  name: "tasksUpdate",
  description: "Update an existing task's status, priority, or content",
  category: "tasks",
  parameters: updateTaskSchema,
  includeByDefault: true,
})
class TasksUpdateTool implements ToolHandler {
  @CatchErrors()
  async execute(args: UpdateTaskParams): Promise<string> {
    const tasks = await loadTasks();
    const task = tasks.find((t) => t.id === args.id);
    if (!task) throw new Error(`Task '${args.id}' not found`);

    if (args.title) task.title = args.title;
    if (args.status) task.status = args.status;
    if (args.priority) task.priority = args.priority;
    if (args.tags) task.tags = args.tags;
    if (args.notes !== undefined) task.notes = args.notes;
    task.updatedAt = new Date().toISOString();

    await saveTasks(tasks);
    return JSON.stringify({ message: "Task updated", task }, null, 2);
  }
}

/**
 * List tasks with optional filters
 */
@Tool({
  id: "tasks-list",
  name: "tasksList",
  description: "List all tasks with optional filters (status, priority, tag)",
  category: "tasks",
  parameters: listTasksSchema,
  includeByDefault: true,
})
class TasksListTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListTasksParams): Promise<string> {
    let tasks = await loadTasks();
    if (args.status) tasks = tasks.filter((t) => t.status === args.status);
    if (args.priority) tasks = tasks.filter((t) => t.priority === args.priority);
    if (args.tag) tasks = tasks.filter((t) => t.tags.includes(args.tag!));

    const stats = {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === "todo").length,
      inProgress: tasks.filter((t) => t.status === "in-progress").length,
      done: tasks.filter((t) => t.status === "done").length,
    };
    return JSON.stringify({ stats, tasks }, null, 2);
  }
}

/**
 * Delete a task
 */
@Tool({
  id: "tasks-delete",
  name: "tasksDelete",
  description: "Delete a task by ID",
  category: "tasks",
  parameters: deleteTaskSchema,
  includeByDefault: true,
})
class TasksDeleteTool implements ToolHandler {
  @CatchErrors()
  async execute(args: DeleteTaskParams): Promise<string> {
    const tasks = await loadTasks();
    const idx = tasks.findIndex((t) => t.id === args.id);
    if (idx === -1) throw new Error(`Task '${args.id}' not found`);
    const removed = tasks.splice(idx, 1)[0];
    await saveTasks(tasks);
    return JSON.stringify({ message: "Task deleted", task: removed });
  }
}

export { TasksCreateTool, TasksDeleteTool, TasksListTool, TasksUpdateTool };

