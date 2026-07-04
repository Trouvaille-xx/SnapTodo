import type { ModelConfig } from '../../shared/types';

export interface AnalysisResult {
  asker: string;
  todoItems: { description: string }[];
}

const SYSTEM_PROMPT = `你是一个任务提取助手。分析用户的聊天截图，提取出以下信息：

1. asker：提问人（是谁在问问题、提出需求）
2. todoItems：提取出的待办事项列表，每条包含一个 description 字段描述需要做什么

请严格按照以下 JSON 格式返回，不要包含其他内容：
{
  "asker": "提问人名称",
  "todoItems": [
    { "description": "待办事项描述" }
  ]
}

如果识别不出提问人，asker 设为 "未知"。
如果有多条待办，全部列在 todoItems 中。`;

/**
 * 从 LLM 响应文本中提取 JSON（处理 markdown 代码块包裹等情况）
 */
function extractJson(text: string): Record<string, unknown> | null {
  // 尝试匹配 ```json ... ``` 代码块
  const blockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const jsonStr = blockMatch ? blockMatch[1].trim() : text.trim();

  try {
    const parsed = JSON.parse(jsonStr);
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // 忽略解析错误
  }
  return null;
}

function validateResult(parsed: Record<string, unknown>): AnalysisResult | null {
  if (typeof parsed.asker !== 'string') return null;
  if (!Array.isArray(parsed.todoItems)) return null;

  const todoItems = parsed.todoItems
    .filter((item: unknown) => typeof item === 'object' && item !== null)
    .map((item: Record<string, unknown>) => ({
      description: typeof item.description === 'string' ? item.description : '',
    }))
    .filter((item) => item.description.length > 0);

  return { asker: parsed.asker || '未知', todoItems };
}

/**
 * 调用 OpenAI 兼容 API 分析截图
 */
export async function analyzeImage(
  imageBase64: string,
  config: ModelConfig,
): Promise<AnalysisResult> {
  if (!config.baseUrl || !config.model || !config.apiKey) {
    console.log('[llm] 未配置模型，跳过分析');
    return { asker: '未知', todoItems: [] };
  }

  // 确保 baseUrl 不以斜杠结尾
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const url = `${baseUrl}/chat/completions`;

  console.log('[llm] 正在调用模型... %s [%s] 图片大小=%d chars', url, config.model, imageBase64.length);

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: '请分析这张截图中的聊天记录，提取待办事项。' },
              { type: 'image_url', image_url: { url: `data:image/png;base64,${imageBase64}` } },
            ],
          },
        ],
        max_tokens: 1024,
      }),
    });

    if (!resp.ok) {
      const errorText = await resp.text().catch(() => 'unknown error');
      console.error('[llm] API 返回错误 %d: %s', resp.status, errorText.slice(0, 500));
      // 400 常表示模型不支持图片或多模态
      if (resp.status === 400) {
        console.error('[llm] 提示：请确认模型 %s 支持视觉/图片输入（多模态模型如 gpt-4o, claude-3.5-sonnet, gemini-1.5-flash）', config.model);
      }
      return { asker: '未知', todoItems: [] };
    }

    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      console.error('[llm] 响应为空');
      return { asker: '未知', todoItems: [] };
    }

    console.log('[llm] 模型返回内容: %s', content.slice(0, 200));
    const parsed = extractJson(content);
    if (!parsed) {
      console.error('[llm] failed to parse JSON from response:', content);
      return { asker: '未知', todoItems: [] };
    }

    const result = validateResult(parsed);
    if (!result) {
      console.error('[llm] 结果结构无效:', JSON.stringify(parsed));
      return { asker: '未知', todoItems: [] };
    }

    console.log('[llm] 分析完成 asker=%s todoItems=%d 条', result.asker, result.todoItems.length);
    return result;
  } catch (err) {
    console.error('[llm] request failed:', err);
    return { asker: '未知', todoItems: [] };
  }
}
