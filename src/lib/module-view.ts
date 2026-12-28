export type ModuleCommand = { cmd: string; desc: string; desc_ru?: string; desc_ua?: string; desc_de?: string; desc_jp?: string; desc_leet?: string; desc_neofit?: string; desc_tiktok?: string; desc_uwu?: string; is_inline?: boolean; is_placeholder?: boolean };

export type SecurityQuota = {
  limit: number;
  used: number;
  remaining: number;
  day_key: string;
  reset_at: string;
};

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined };

export type HotaruPackageView = {
  format: "hmod";
  sha256: string;
  compressed_size: number;
  uncompressed_size: number;
  file_count: number;
  code_files: number;
  code_lines: number;
  entrypoint: string | null;
  entrypoint_path: string | null;
  sdk: string | null;
  python: string | null;
  permissions: string[];
  dependencies: string[];
  truncated: boolean;
  files: Array<{
    path: string;
    size: number;
    language: string;
    binary: boolean;
    truncated: boolean;
    content: string | null;
  }>;
};

export type ModuleComment = {
  id:string; body:string; author_name:string;author_username:string|null;author_telegram_id?:string|null;
  author_key?:string;likes?:number;liked?:boolean;reply_to?:{id:string;body:string;author_name:string}|null;
  author_photo_url:string|null;is_hidden:boolean;is_official_developer:boolean;
  can_edit:boolean;created_at:string;updated_at:string;replies:ModuleComment[];
};
export type ModuleView = {
  comments?:ModuleComment[];more?:boolean;total?:number;
  saved?:boolean;
  targetModule: {
    id:string;platform: string;locales:JsonValue;
    name: string;
    class_name: string;
    description: string;
    developer: string;
    version: string;changelog:string|null;
    banner: string | null;
    tags: string | null;
    source_owner: string;
    commands: ModuleCommand[];
    dependencies: string[];
    raw_code: string;
    source_hash: string;
    raw_code_size: number | null;
    updated_at: string;
  };
  revisions: Array<{
    id: string;
    revision_no: number;version:string;changelog:string|null;
    raw_code: string;
    source_hash: string;
    raw_code_size: number | null;
    created_at: string;
  }>;
  user: { id:string; avatar_key?:string; display_name: string; username: string | null; photo_url: string | null } | null;
  ratingSummary: { likes: number; dislikes: number; userAction: "like" | "dislike" | null };
  securityHash?:string;
  securityCheck: {
    raw_code_sha256?:string;
    checked: true;
    verdict: "safe" | "suspicious" | "unsafe";
    label: string;
    confidence: number;
    summary: string;
    created_at: string;
    details: JsonValue;
    quota?: SecurityQuota;
    ai_failed?: boolean;
  } | null;
  securityQuota: SecurityQuota | null;
  officialDeveloper: boolean;
  sourceToken: string;
  hotaruPackage?: HotaruPackageView | null;
};
