// Cấu trúc dữ liệu: Phương pháp → Bước → Ca.
// Thêm Roux sau này chỉ cần thêm một MethodDef mới (CMLL, EO/LSE...) và một kiểu "view" nếu cần mask khác.

export type ViewKind = 'f2l' | 'f2l-FL' | 'f2l-BR' | 'f2l-BL' | 'oll' | 'pll' | 'full' | 'cll' | 'cmll' | 'fb' | 'sb' | 'lse' | 'eo' | 'centers' | 'meo' | 'mco' | 'mep' | 'mcp' | 'pl3e' | 'pl4e' | 'skc' | 'skx';

export interface CaseDef {
  id: string; // duy nhất toàn app, ví dụ "oll-21"
  name: string;
  group: string;
  slot?: string; // F2L nâng cao: ô cần ghép
  free?: 'FL' | 'BR' | 'BL'; // F2L nâng cao: ô khác phải còn trống, công thức được phép xáo
  algs: string[]; // công thức mặc định; alg đầu tiên dùng để dựng ca
}

export interface StepDef {
  id: string;
  name: string;
  view: ViewKind;
  cases: CaseDef[];
}

export interface MethodDef {
  id: string;
  name: string;
  puzzle?: string; // mặc định '333'
  cube?: number; // NxN, mặc định 3
  steps: StepDef[];
}
