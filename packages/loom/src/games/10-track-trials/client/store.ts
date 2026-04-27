import { create } from "zustand";
import type { SongwriterIdolClientState } from "../state";

/** Local/UI state for the songwriter game */
interface SongwriterIdolStore {
  // Server state synced
  state: SongwriterIdolClientState;
  viewerId: number;
  isComplete: boolean;

  // Local form state for lyrics
  title: string;
  verse1: string;
  preChorus: string;
  chorus: string;

  // Local form state for album name
  albumNameInput: string;

  // Submitting state
  isSubmitting: boolean;

  // Track expansion state
  expandedTrack: number | null;

  // Leaderboard view state
  showLeaderboard: boolean;
  leaderboardTab: "tracks" | "album";
  selectedLeaderboardRound: number;

  // Actions
  sync: (state: SongwriterIdolClientState, viewerId: number, isComplete: boolean) => void;
  setTitle: (value: string) => void;
  setVerse1: (value: string) => void;
  setPreChorus: (value: string) => void;
  setChorus: (value: string) => void;
  setAlbumNameInput: (value: string) => void;
  setSubmitting: (value: boolean) => void;
  setExpandedTrack: (round: number | null) => void;
  setShowLeaderboard: (value: boolean) => void;
  setLeaderboardTab: (tab: "tracks" | "album") => void;
  setSelectedLeaderboardRound: (round: number) => void;
  clearForm: () => void;
}

const INITIAL_STATE: SongwriterIdolClientState = {
  seasonId: "",
  seasonName: "Season 1",
  seasonDay: 1,
  currentUnlockedRound: 1,
  totalRounds: 10,
  roundThemes: [],
  tracks: [],
  completedRounds: [],
  availableRounds: [1],
  activeWritingRound: null,
  currentTheme: "",
  currentPrompt: "",
  latestScore: null,
  cumulativeScore: 0,
  albumName: null,
  canNameAlbum: false,
  canFinish: false,
  earnedBadge: null,
  trackLeaderboards: {},
  albumLeaderboard: { entries: [] },
};

export const useSongwriterIdolStore = create<SongwriterIdolStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  title: "",
  verse1: "",
  preChorus: "",
  chorus: "",
  albumNameInput: "",
  isSubmitting: false,
  expandedTrack: null,
  showLeaderboard: false,
  leaderboardTab: "tracks",
  selectedLeaderboardRound: 1,

  sync: (state, viewerId, isComplete) =>
    set((prev) => ({
      state: { ...prev.state, ...state },
      viewerId,
      isComplete,
      isSubmitting: false,
    })),

  setTitle: (value) => set({ title: value }),
  setVerse1: (value) => set({ verse1: value }),
  setPreChorus: (value) => set({ preChorus: value }),
  setChorus: (value) => set({ chorus: value }),
  setAlbumNameInput: (value) => set({ albumNameInput: value }),
  setSubmitting: (value) => set({ isSubmitting: value }),
  setExpandedTrack: (round) => set({ expandedTrack: round }),
  setShowLeaderboard: (value) => set({ showLeaderboard: value }),
  setLeaderboardTab: (tab) => set({ leaderboardTab: tab }),
  setSelectedLeaderboardRound: (round) => set({ selectedLeaderboardRound: round }),
  clearForm: () => set({ title: "", verse1: "", preChorus: "", chorus: "" }),
}));
