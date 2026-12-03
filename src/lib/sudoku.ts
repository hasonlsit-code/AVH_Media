export type SudokuDifficulty = "easy" | "medium" | "hardcore";

export interface SudokuPuzzle {
  difficulty: SudokuDifficulty;
  puzzle: number[]; // 81 ô, 0 = ô trống
  solution: number[]; // 81 ô đáp án duy nhất
  givensCount: number;
}

/**
 * Lấy ngày hiện tại theo múi giờ Việt Nam (UTC+7) dạng YYYY-MM-DD.
 * Dùng thống nhất cho reset sau 00:00 hàng ngày (Trợ giúp Sudoku & 1 lượt/ngày May Rủi).
 */
export function getVietnamDateKey(date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isValidPlacement(board: number[], idx: number, num: number): boolean {
  const row = Math.floor(idx / 9);
  const col = idx % 9;
  const rowStart = row * 9;

  for (let c = 0; c < 9; c++) {
    if (board[rowStart + c] === num) return false;
  }
  for (let r = 0; r < 9; r++) {
    if (board[r * 9 + col] === num) return false;
  }

  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (board[(boxRow + r) * 9 + (boxCol + c)] === num) return false;
    }
  }
  return true;
}

function fillBoard(board: number[], idx = 0): boolean {
  if (idx === 81) return true;
  if (board[idx] !== 0) return fillBoard(board, idx + 1);

  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const num of nums) {
    if (isValidPlacement(board, idx, num)) {
      board[idx] = num;
      if (fillBoard(board, idx + 1)) return true;
      board[idx] = 0;
    }
  }
  return false;
}

/**
 * Đếm số nghiệm bằng thuật toán MRV (Minimum Remaining Values),
 * dừng ngay khi đạt limit (thường = 2 để kiểm tra nghiệm duy nhất cực nhanh).
 */
function countSolutions(board: number[], limit = 2): number {
  let bestIdx = -1;
  let bestCandidates: number[] | null = null;

  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const candidates: number[] = [];
    for (let n = 1; n <= 9; n++) {
      if (isValidPlacement(board, i, n)) candidates.push(n);
    }
    if (candidates.length === 0) return 0;
    if (!bestCandidates || candidates.length < bestCandidates.length) {
      bestCandidates = candidates;
      bestIdx = i;
      if (candidates.length === 1) break;
    }
  }

  if (bestIdx === -1 || !bestCandidates) return 1;

  let total = 0;
  for (const num of bestCandidates) {
    board[bestIdx] = num;
    total += countSolutions(board, limit - total);
    board[bestIdx] = 0;
    if (total >= limit) return total;
  }
  return total;
}

/**
 * Đánh giá xem câu đố có cần kỹ thuật nâng cao (vượt ngoài Naked Singles đơn giản) không,
 * giúp cấp độ "Vào mà húp" thực sự cực khó chứ không chỉ ít số.
 */
function solveNakedSinglesCount(puzzle: number[]): number {
  const b = [...puzzle];
  let progress = true;
  let solved = 0;
  while (progress) {
    progress = false;
    for (let i = 0; i < 81; i++) {
      if (b[i] !== 0) continue;
      let lastValid = 0;
      let count = 0;
      for (let n = 1; n <= 9; n++) {
        if (isValidPlacement(b, i, n)) {
          lastValid = n;
          count++;
          if (count > 1) break;
        }
      }
      if (count === 1) {
        b[i] = lastValid;
        solved++;
        progress = true;
      }
    }
  }
  return b.filter((v) => v === 0).length;
}

const TARGET_GIVENS: Record<SudokuDifficulty, number> = {
  easy: 42,
  medium: 32,
  hardcore: 22, // "Vào mà húp": siêu ít gợi ý (22-24 ô), bắt buộc nghiệm duy nhất + nhiều nhánh ẩn!
};

export function generateSudoku(difficulty: SudokuDifficulty): SudokuPuzzle {
  const targetGivens = TARGET_GIVENS[difficulty];
  const attempts = difficulty === "hardcore" ? 4 : 1;

  let bestPuzzle: SudokuPuzzle | null = null;
  let bestHardScore = -1;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const solution = new Array<number>(81).fill(0);
    fillBoard(solution, 0);

    const puzzle = [...solution];
    let givens = 81;
    const indices = shuffle(Array.from({ length: 81 }, (_, i) => i));

    for (const idx of indices) {
      if (givens <= targetGivens) break;
      const backup = puzzle[idx];
      puzzle[idx] = 0;

      // Luôn kiểm tra đảm bảo chỉ có ĐÚNG 1 nghiệm duy nhất
      const checkBoard = [...puzzle];
      if (countSolutions(checkBoard, 2) !== 1) {
        puzzle[idx] = backup;
      } else {
        givens--;
      }
    }

    const remainingAfterSingles = solveNakedSinglesCount(puzzle);
    const hardScore = remainingAfterSingles * 10 + (81 - givens);

    if (!bestPuzzle || hardScore > bestHardScore) {
      bestHardScore = hardScore;
      bestPuzzle = {
        difficulty,
        puzzle,
        solution,
        givensCount: givens,
      };
    }

    if (
      difficulty === "hardcore" &&
      givens <= 24 &&
      remainingAfterSingles >= 35
    ) {
      break;
    }
  }

  return bestPuzzle!;
}
