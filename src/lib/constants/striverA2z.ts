import type { LeetCodeDifficulty } from "@/types";

export const DSA_PLATFORMS = [
  "LeetCode",
  "GeeksforGeeks",
  "CodeStudio",
  "Codeforces",
  "HackerRank",
  "InterviewBit",
  "Other",
] as const;

export const DEFAULT_DSA_TOPICS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Strings",
  "Linked List",
  "Recursion & Backtracking",
  "Bit Manipulation",
  "Stack & Queue",
  "Heaps / Priority Queue",
  "Greedy",
  "Binary Trees",
  "Binary Search Trees",
  "Graphs",
  "Dynamic Programming",
  "Tries",
] as const;

export interface StriverSheetItem {
  step: string;
  title: string;
  topic: string;
  difficulty: LeetCodeDifficulty;
  platform: string;
}

/**
 * Curated Striver A2Z reference checklist (structure only — zero fake completion stats).
 * Checking an item persists a real row in the user's Supabase `dsa_problems` table.
 */
export const STRIVER_A2Z_SHEET: StriverSheetItem[] = [
  // Step 3: Arrays
  { step: "Step 3 · Arrays", title: "Largest Element in Array", topic: "Arrays & Hashing", difficulty: "easy", platform: "CodeStudio" },
  { step: "Step 3 · Arrays", title: "Check if Array is Sorted and Rotated", topic: "Arrays & Hashing", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "Two Sum", topic: "Arrays & Hashing", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "Maximum Subarray (Kadane's Algorithm)", topic: "Arrays & Hashing", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "Sort Colors (Dutch National Flag)", topic: "Two Pointers", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "Majority Element", topic: "Arrays & Hashing", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "3Sum", topic: "Two Pointers", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 3 · Arrays", title: "Merge Intervals", topic: "Arrays & Hashing", difficulty: "medium", platform: "LeetCode" },
  // Step 4: Binary Search
  { step: "Step 4 · Binary Search", title: "Binary Search to Find X", topic: "Binary Search", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 4 · Binary Search", title: "Search in Rotated Sorted Array", topic: "Binary Search", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 4 · Binary Search", title: "Koko Eating Bananas", topic: "Binary Search", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 4 · Binary Search", title: "Median of Two Sorted Arrays", topic: "Binary Search", difficulty: "hard", platform: "LeetCode" },
  // Step 6: Linked List
  { step: "Step 6 · Linked List", title: "Reverse Linked List", topic: "Linked List", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 6 · Linked List", title: "Detect Cycle in Linked List", topic: "Linked List", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 6 · Linked List", title: "LRU Cache", topic: "Linked List", difficulty: "medium", platform: "LeetCode" },
  // Step 9: Stack & Queue
  { step: "Step 9 · Stack & Queue", title: "Valid Parentheses", topic: "Stack & Queue", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 9 · Stack & Queue", title: "Next Greater Element", topic: "Stack & Queue", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 9 · Stack & Queue", title: "Largest Rectangle in Histogram", topic: "Stack & Queue", difficulty: "hard", platform: "LeetCode" },
  // Step 10: Sliding Window
  { step: "Step 10 · Sliding Window", title: "Longest Substring Without Repeating Characters", topic: "Sliding Window", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 10 · Sliding Window", title: "Minimum Window Substring", topic: "Sliding Window", difficulty: "hard", platform: "LeetCode" },
  // Step 13: Trees
  { step: "Step 13 · Binary Trees", title: "Level Order Traversal", topic: "Binary Trees", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 13 · Binary Trees", title: "Diameter of Binary Tree", topic: "Binary Trees", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 13 · Binary Trees", title: "Lowest Common Ancestor of a Binary Tree", topic: "Binary Trees", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 13 · Binary Trees", title: "Binary Tree Maximum Path Sum", topic: "Binary Trees", difficulty: "hard", platform: "LeetCode" },
  // Step 15: Graphs
  { step: "Step 15 · Graphs", title: "Number of Islands", topic: "Graphs", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 15 · Graphs", title: "Rotting Oranges", topic: "Graphs", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 15 · Graphs", title: "Course Schedule (Topological Sort)", topic: "Graphs", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 15 · Graphs", title: "Dijkstra's Shortest Path", topic: "Graphs", difficulty: "medium", platform: "GeeksforGeeks" },
  // Step 16: DP
  { step: "Step 16 · Dynamic Programming", title: "Climbing Stairs", topic: "Dynamic Programming", difficulty: "easy", platform: "LeetCode" },
  { step: "Step 16 · Dynamic Programming", title: "House Robber", topic: "Dynamic Programming", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 16 · Dynamic Programming", title: "Coin Change", topic: "Dynamic Programming", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 16 · Dynamic Programming", title: "Longest Increasing Subsequence", topic: "Dynamic Programming", difficulty: "medium", platform: "LeetCode" },
  { step: "Step 16 · Dynamic Programming", title: "Edit Distance", topic: "Dynamic Programming", difficulty: "hard", platform: "LeetCode" },
];
