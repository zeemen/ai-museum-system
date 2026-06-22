import fs from "fs";
import path from "path";
import { errorMessage } from "./errors";

// Mapping from design stages to local directories relative to process.cwd()
const STAGE_DIRS: { [key: string]: string } = {
  curation: "01-展馆策划（策展大纲和布展大纲）",
  master_design: "02-主案设计（空间规划和设计）",
  exhibit_design: "03-展陈（展品展项）设计",
  wall_design: "04-展陈立面设计",
  digital_design: "05-多媒体展项",
  lighting_design: "06-灯光照明设计",
};

interface KnowledgeChunk {
  fileName: string;
  sectionTitle: string;
  content: string;
  score?: number;
}

// Extract clean text from HTML by removing script/style tags and extracting content
function cleanHtmlText(html: string): string {
  // Strip head, script, style
  let text = html.replace(/<head>[\s\S]*?<\/head>/gi, "");
  text = text.replace(/<script[\s\S]*?<\/script>/gi, "");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, "");
  // Replace divs/paragraphs/rows with clean text newlines
  text = text.replace(/<\/p>|<\/div>|<\/tr>|<\/li>/gi, "\n");
  text = text.replace(/<[^>]+>/g, " ");
  // Decodes some basic html entities
  text = text.replace(/&nbsp;/g, " ")
             .replace(/&lt;/g, "<")
             .replace(/&gt;/g, ">")
             .replace(/&amp;/g, "&");
  
  // Collapse whitespace
  return text.split("\n")
             .map(line => line.trim())
             .filter(line => line.length > 0)
             .join("\n");
}

// Split markdown file into logical sections based on headers
function chunkMarkdown(fileName: string, content: string): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  const lines = content.split("\n");
  let currentTitle = "General Guidelines";
  let currentBody: string[] = [];

  for (const line of lines) {
    if (line.startsWith("#")) {
      if (currentBody.length > 0) {
        chunks.push({
          fileName,
          sectionTitle: currentTitle,
          content: currentBody.join("\n").trim()
        });
        currentBody = [];
      }
      currentTitle = line.replace(/^#+\s+/, "").trim();
    } else {
      currentBody.push(line);
    }
  }
  
  if (currentBody.length > 0) {
    chunks.push({
      fileName,
      sectionTitle: currentTitle,
      content: currentBody.join("\n").trim()
    });
  }

  return chunks;
}

// Split HTML file into logical sections by divs/sections or heading text
function chunkHtml(fileName: string, content: string): KnowledgeChunk[] {
  const cleanText = cleanHtmlText(content);
  const chunks: KnowledgeChunk[] = [];
  const lines = cleanText.split("\n");
  
  // Group lines in small batches of 20 lines to form context chunks
  const chunkSize = 20;
  for (let i = 0; i < lines.length; i += chunkSize) {
    const chunkLines = lines.slice(i, i + chunkSize);
    chunks.push({
      fileName,
      sectionTitle: `Manual Section ${Math.floor(i / chunkSize) + 1}`,
      content: chunkLines.join("\n")
    });
  }

  return chunks;
}

// Search and retrieve relevant sections from the stage's folder
export function getKnowledgeContext(stage: string, queryKeywords: string[] = []): string {
  const dirName = STAGE_DIRS[stage];
  if (!dirName) return "";

  // The documentation folders are sitting one level above process.cwd()
  const docFolderPath = path.join(process.cwd(), "..", dirName);
  
  if (!fs.existsSync(docFolderPath)) {
    console.warn(`Knowledge folder not found at: ${docFolderPath}`);
    return `[System Notice: Dynamic methodology docs in folder "${dirName}" are missing, using default presets.]`;
  }

  try {
    const files = fs.readdirSync(docFolderPath);
    const allChunks: KnowledgeChunk[] = [];

    for (const file of files) {
      const filePath = path.join(docFolderPath, file);
      const ext = path.extname(file).toLowerCase();
      
      // Skip hidden files
      if (file.startsWith(".")) continue;

      if (ext === ".md" || ext === ".html" || ext === ".htm") {
        const stats = fs.statSync(filePath);
        if (stats.isFile()) {
          const content = fs.readFileSync(filePath, "utf-8");
          if (ext === ".md") {
            allChunks.push(...chunkMarkdown(file, content));
          } else {
            allChunks.push(...chunkHtml(file, content));
          }
        }
      }
    }

    if (allChunks.length === 0) {
      return `[System Notice: No markdown or HTML documents found in knowledge base "${dirName}".]`;
    }

    // Score chunks based on term matching
    let selectedChunks = allChunks;
    if (queryKeywords.length > 0) {
      const cleanKeywords = queryKeywords.map(k => k.toLowerCase().trim()).filter(k => k.length > 0);
      
      if (cleanKeywords.length > 0) {
        selectedChunks = allChunks.map(chunk => {
          let score = 0;
          const searchSpace = (chunk.sectionTitle + " " + chunk.content).toLowerCase();
          
          for (const word of cleanKeywords) {
            // Count occurrences
            const regex = new RegExp(word.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), 'g');
            const matches = searchSpace.match(regex);
            if (matches) {
              score += matches.length * 5; // Matches are heavily weighted
            }
          }
          return { ...chunk, score };
        });

        // Filter and sort by score
        selectedChunks = selectedChunks
          .filter(c => (c.score || 0) > 0)
          .sort((a, b) => (b.score || 0) - (a.score || 0));
      }
    }

    // Return the top 4 chunks (or top 4 general chunks if no query matching found)
    const finalChunks = selectedChunks.slice(0, 4);
    if (finalChunks.length === 0) {
      // Fallback to top 4 general chunks if no direct term match
      return allChunks.slice(0, 4).map(formatChunk).join("\n\n---\n\n");
    }

    return finalChunks.map(formatChunk).join("\n\n---\n\n");

  } catch (err: unknown) {
    console.error(`Error reading knowledge documents for stage ${stage}:`, err);
    return `[Error loading local knowledge files: ${errorMessage(err)}]`;
  }
}

function formatChunk(chunk: KnowledgeChunk): string {
  return `### 引用文献: [${chunk.fileName}] - ${chunk.sectionTitle}\n${chunk.content}`;
}
