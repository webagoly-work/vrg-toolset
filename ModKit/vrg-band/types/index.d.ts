/** Where the session's directory stands, as the band shows it. */
export type Where = {
  /** The checkout's top folder, as git spells it; '' outside a work tree. */
  root: string
  /** The folder's last name. */
  name: string
  /** The branch, or 'HEAD' when detached. */
  branch: string
  /** Commits not on the upstream (or on origin/<branch>); null when there is none to compare with. */
  ahead: number | null
  /** Changed and untracked files. */
  dirty: number
  /** This checkout is a linked worktree, not the main one. */
  isWorktree: boolean
  /** 'backup': the session is in a bare backup repo; 'copy': a VRG checkout that is not the work root; '' all well. */
  alarm: 'backup' | 'copy' | 'norepo' | ''
}

declare module 'claude-code' {
  interface PluginState {
    'vrg-band': { where: Where | null; go: string | null }
  }
}
