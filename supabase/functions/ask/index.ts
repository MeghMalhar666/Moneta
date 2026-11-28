import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('AI_API_KEY') || Deno.env.get('GROQ_API_KEY');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Missing AI_API_KEY' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { question, entries } = await req.json();
    if (!Array.isArray(entries) || entries.length === 0) {
      return new Response(
        JSON.stringify({ answer: "I couldn't find that in your recordings.", citedEntryIds: [] }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const contextText = entries
      .map((e: { id: string; entry_date: string; started_at: string; text: string }) =>
        `[id=${e.id} | ${e.entry_date} ${e.started_at}] ${e.text}`
      )
      .join('\n');

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Answer strictly from the recorded notes below. Never invent facts or give medical advice. If missing, return {"answer":"I couldn\'t find that in your recordings.","citedEntryIds":[]}. Otherwise return {"answer":"...","citedEntryIds":["..."]}.',
          },
          { role: 'user', content: `Notes:\n${contextText}\n\nQuestion: ${question}` },
        ],
      }),
    });

    const data = await groqRes.json();
    const content = data.choices?.[0]?.message?.content ?? '{}';
    return new Response(content, {
      status: groqRes.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
