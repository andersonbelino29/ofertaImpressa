"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { membersApi, membersKeys } from "./members-api";

export function useMembers(search = "") {
	return useQuery({
		queryKey: membersKeys.list(search),
		queryFn: () => membersApi.list(search),
		placeholderData: keepPreviousData,
	});
}

export function useInvitations(enabled = true) {
	return useQuery({
		queryKey: membersKeys.invitations,
		queryFn: membersApi.invitations,
		enabled,
	});
}

/** Every write refreshes members and invitations. */
function useMembersMutation<TInput, TResult>(
	fn: (input: TInput) => Promise<TResult>,
) {
	const client = useQueryClient();
	return useMutation({
		mutationFn: fn,
		onSuccess: () => client.invalidateQueries({ queryKey: membersKeys.all }),
	});
}

export const useInviteMember = () => useMembersMutation(membersApi.invite);
export const useUpdateMemberRole = () =>
	useMembersMutation(membersApi.updateRole);
export const useRemoveMember = () => useMembersMutation(membersApi.remove);
export const useCancelInvitation = () =>
	useMembersMutation(membersApi.cancelInvitation);
