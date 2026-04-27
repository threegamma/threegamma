import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { BiggestAHAction, BiggestAHState, Post } from "../state";

function randomKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "ugc-";
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

interface PostPairContent {
  postA: Post;
  postB: Post;
}

const { phase, action } = createGameFactories<BiggestAHState, BiggestAHAction>();

export const phases = {
  voting: phase({
    async getActions(_services, state, _playerId) {
      if (!state.hasVoted) {
        if (!state.postA || !state.postB) return [];
        return [
          action({
            name: "vote",
            label: `Vote for "${state.postA.title}"`,
            data: { optionId: "postA" },
          }),
          action({
            name: "vote",
            label: `Vote for "${state.postB.title}"`,
            data: { optionId: "postB" },
          }),
        ];
      }

      if (!state.submittedContentKey) {
        return [
          action({
            name: "submit_content",
            label: "Submit your own post pair",
            data: {
              postA: { title: "", body: "" },
              postB: { title: "", body: "" },
            },
          }),
        ];
      }

      return [];
    },

    async onEnter(services, state): Promise<PhaseResult<BiggestAHState>> {
      console.log(`[BiggestAH] onEnter: state.contentKey=${state.contentKey}`);
      if (state.contentKey) {
        const specific = await services.content.get<PostPairContent>("posts", state.contentKey);
        console.log(
          `[BiggestAH] content.get("posts", "${state.contentKey}") => ${specific ? `found (postA.id=${specific.postA?.id})` : "null"}`,
        );
        if (specific) {
          state.postA = specific.postA;
          state.postB = specific.postB;
        }
      }

      if (!state.postA || !state.postB) {
        console.log(
          `[BiggestAH] Falling through to random selection (postA=${!!state.postA}, postB=${!!state.postB})`,
        );
        const allPosts = await services.content.list<PostPairContent>("posts");
        if (!allPosts || allPosts.length === 0) {
          await services.events.toast({ message: "No posts available", type: "error" });
          return {
            state,
            complete: true,
            results: [{ playerId: state.players[0].id, outcome: "complete" }],
          };
        }
        const chosen = await services.random.randomChoice(allPosts);
        state.contentKey = chosen.key ?? "0";
        state.postA = chosen.value.postA;
        state.postB = chosen.value.postB;
      }

      const existingVote = await services.voting.getVote(state.contentKey);
      if (existingVote) {
        state.hasVoted = true;
        state.playerVote = existingVote;
        state.tallies = await services.voting.tally(state.contentKey);
      }

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<BiggestAHState>> {
      if (action.name === "vote") {
        const { optionId } = action.data;
        if (optionId !== "postA" && optionId !== "postB") {
          await services.events.toast({ message: "Invalid vote option", type: "error" });
          return { state };
        }

        await services.voting.vote(state.contentKey, optionId);
        state.hasVoted = true;
        state.playerVote = optionId;
        state.tallies = await services.voting.tally(state.contentKey);

        await services.events.toast({ message: "Vote recorded!", type: "success" });
        await services.events.playSound("chime");

        return { state };
      }

      if (action.name === "submit_content") {
        const { postA, postB } = action.data;
        if (!postA.title || !postA.body || !postB.title || !postB.body) {
          await services.events.toast({ message: "All fields are required", type: "error" });
          return { state };
        }

        const key = randomKey();
        await services.content.setKeyed("posts", key, {
          postA: { id: `${key}-a`, title: postA.title, body: postA.body },
          postB: { id: `${key}-b`, title: postB.title, body: postB.body },
        });

        state.submittedContentKey = key;
        await services.events.toast({ message: "Content submitted!", type: "success" });

        return { state };
      }

      throw new Error("Invalid action");
    },
  }),
};
