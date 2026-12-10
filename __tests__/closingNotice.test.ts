import { OWNER_CLOSING_NOTICE, CLOSING_NOTICE } from '../src/api/endpoints';

describe('Closing Notice Logic & Endpoints', () => {
  it('has valid endpoints defined for closing notice', () => {
    expect(OWNER_CLOSING_NOTICE).toBe('/api/owner/closing-notice');
    expect(CLOSING_NOTICE).toBe('/api/closing-notice');
  });

  const isNoticeActive = (notice: {
    isActive?: boolean;
    toDate?: string;
  }, currentDateYMD: string): boolean => {
    if (!notice || !notice.isActive) return false;
    if (!notice.toDate) return false;
    return notice.toDate >= currentDateYMD;
  };

  it('correctly marks notice as active when toDate is today or in the future', () => {
    const today = '2026-11-22';
    expect(isNoticeActive({ isActive: true, toDate: '2026-11-25' }, today)).toBe(true);
    expect(isNoticeActive({ isActive: true, toDate: '2026-11-22' }, today)).toBe(true);
  });

  it('correctly marks notice as expired when toDate is in the past', () => {
    const today = '2026-11-22';
    expect(isNoticeActive({ isActive: true, toDate: '2026-11-21' }, today)).toBe(false);
    expect(isNoticeActive({ isActive: true, toDate: '2026-10-01' }, today)).toBe(false);
  });

  it('correctly returns false if notice is toggled off (isActive = false)', () => {
    const today = '2026-11-22';
    expect(isNoticeActive({ isActive: false, toDate: '2026-11-30' }, today)).toBe(false);
  });

  it('correctly handles ALL branch vs specific branch targeting', () => {
    const noticeAll = { branchId: 'ALL', branchName: 'All Branches' };
    const noticeBranch = { branchId: 'branch_123', branchName: 'Main Outlet' };

    const appliesToBranch = (notice: any, targetBranchId: string) => {
      return notice.branchId === 'ALL' || notice.branchId === targetBranchId;
    };

    expect(appliesToBranch(noticeAll, 'branch_123')).toBe(true);
    expect(appliesToBranch(noticeAll, 'branch_999')).toBe(true);
    expect(appliesToBranch(noticeBranch, 'branch_123')).toBe(true);
    expect(appliesToBranch(noticeBranch, 'branch_999')).toBe(false);
  });
});
