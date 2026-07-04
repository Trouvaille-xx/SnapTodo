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
 * 从 LLM 响应文本中提取 JSON
 * 处理推理模型的 <think> 标签、markdown 代码块包裹等情况
 */
function extractJson(text: string): Record<string, unknown> | null {
  // 1. 去掉推理模型的 <think>...</think> 块（MiniMax M3 / DeepSeek-R1）
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // 2. 尝试匹配 ```json ... ``` 代码块
  const blockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (blockMatch) {
    cleaned = blockMatch[1].trim();
  }

  // 3. 如果清理后的文本不含 { ，尝试从原文中找 JSON
  if (!cleaned.includes('{')) {
    // 直接找第一个 { 到最后一个 } 之间的内容
    const objMatch = text.match(/\{[\s\S]*\}/);
    if (objMatch) cleaned = objMatch[0];
  }

  try {
    const parsed = JSON.parse(cleaned);
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    console.error('[llm] JSON 解析失败，原文:', cleaned.slice(0, 300));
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
              { type: 'image_url', image_url: { url: imageBase64 } },
            ],
          },
        ],
        max_tokens: 2048,
      }),
    });

    // 输出请求摘要
    console.log('[llm] 请求已发送，图片 URL 前缀:', imageBase64.slice(0, 60), '...');

    if (!resp.ok) {
      const errorText = await resp.text().catch(() => 'unknown');
      console.error('[llm] API 返回 %d，完整响应:', resp.status, errorText);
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

    console.log('[llm] 模型返回内容 (完整):', content);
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
