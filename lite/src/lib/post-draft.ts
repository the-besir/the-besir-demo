/** 쓰던 게시글을 두는 자리. 같은 기기를 여러 계정이 써도 섞이지 않게 계정마다 따로 */
export const postDraftKey = (uid: string | undefined) => (uid ? `lite.post-draft:${uid}` : null);
