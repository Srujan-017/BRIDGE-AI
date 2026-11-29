// Friendly names for the generated API types. Edit the Pydantic models, not this list's shapes.
import type { components } from "./types.gen";

type Schemas = components["schemas"];

export type Lang = Schemas["Analysis"]["lang"];
export type HealthResponse = Schemas["HealthResponse"];
export type ErrorResponse = Schemas["ErrorResponse"];
export type ErrorCode = Schemas["ErrorCode"];
export type ExtractionResult = Schemas["ExtractionResult"];
export type AnalyzeResponse = Schemas["AnalyzeResponse"];
export type Answer = Schemas["Answer"];
export type Limits = Schemas["Limits"];
export type ExtractedPage = Schemas["ExtractedPage"];
export type UncertainWord = Schemas["UncertainWord"];
export type ProgressEvent = Schemas["ProgressEvent"];
export type StreamEvent =
  | ProgressEvent
  | Schemas["ResultEvent"]
  | Schemas["ErrorEvent"]
  | Schemas["TokenEvent"]
  | Schemas["AnswerEvent"];
export type Analysis = Schemas["Analysis"];
export type KeyDetail = Schemas["KeyDetail"];
export type SourceRef = Schemas["SourceRef"];
export type Segment = Schemas["Segment"];
export type ReadingLevel = Analysis["readingLevel"];
export type ChecklistItem = Schemas["ChecklistItem"];
