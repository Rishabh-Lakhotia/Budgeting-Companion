import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({error:"Audio file missing"},{status:400});
    }

    const client = new OpenAI({apiKey:process.env.OPENAI_API_KEY});
    const transcript = await client.audio.transcriptions.create({
      file: audio,
      model: "gpt-4o-mini-transcribe"
    });

    return NextResponse.json({text:transcript.text});
  } catch (error) {
    return NextResponse.json(
      {error:error instanceof Error ? error.message : "Transcription failed"},
      {status:500}
    );
  }
}
