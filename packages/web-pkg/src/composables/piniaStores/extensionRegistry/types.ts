import { Action } from '../../actions'
import { SearchProvider, SideBarPanel } from '../../../components'
import { AppNavigationItem } from '../../../apps'
import { Item, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { FolderView } from '../../../ui'
import { Component, Slot } from 'vue'
import { RouteLocationNamedRaw } from 'vue-router'
import { StringUnionOrAnyString } from '../../../utils'
import { SortField } from '../../sort'
import type { ResourceIndicator } from '../../resources/useResourceIndicators'

export type ExtensionType = StringUnionOrAnyString<
  | 'action'
  | 'appMenuItem'
  | 'quickMenuItem'
  | 'notificationHandler'
  | 'customComponent'
  | 'folderView'
  | 'search'
  | 'sidebarNav'
  | 'sidebarPanel'
  | 'accountExtension'
  | 'floatingActionButton'
  | 'folderVault'
  | 'resourceIndicator'
  | 'resourceTransformer'
  | 'sortFieldModifier'
  | 'resourceTableColumn'
>

export type Extension = {
  id: string
  type: ExtensionType
  extensionPointIds?: string[]
  userPreference?: {
    optionLabel?: string
  }
}

export interface ActionExtension extends Extension {
  type: 'action'
  action: Action
}

export interface SearchExtension extends Extension {
  type: 'search'
  searchProvider: SearchProvider
}

export interface SidebarNavExtension extends Extension {
  type: 'sidebarNav'
  navItem: AppNavigationItem
}

export interface SidebarPanelExtension<
  R extends Item,
  P extends Item,
  T extends Item
> extends Extension {
  type: 'sidebarPanel'
  panel: SideBarPanel<R, P, T>
}

export interface FolderViewExtension extends Extension {
  type: 'folderView'
  folderView: FolderView
}

export interface CustomComponentExtension extends Extension {
  type: 'customComponent'
  content: Slot | Component
  componentProps?: () => Record<string, unknown>
}

export interface AccountExtension extends Extension {
  type: 'accountExtension'
  content: Slot | Component
  label: () => string
  icon: string
}

export type FloatingActionButtonExtensionMode = 'drop' | 'handler'

export interface FloatingActionButtonExtension extends Extension {
  type: 'floatingActionButton'
  label: () => string
  isVisible?: () => boolean
  isDisabled?: () => boolean
  color?: string
  icon?: string
  mode: () => FloatingActionButtonExtensionMode
  handler?: () => Promise<void> | void
  dropComponent?: Component
}

export interface CreateNewActionExtension extends Extension {
  type: 'createNewAction'
  isActive: () => boolean
  handler: () => Promise<void> | void
  mode: FloatingActionButtonExtensionMode
  dropComponent?: Component
  label?: () => string
  icon?: string
  /** kosmos: Vorrang beim Neu-Knopf der Files-App, höhere Zahl gewinnt (Default 0) */
  priority?: number
}

export interface AppMenuItemExtension extends Extension {
  type: 'appMenuItem'
  label: () => string
  /**
   * kosmos: name of a group in the app menu. Items with the same group are listed together below a heading
   * with that name. Items without a group stay in the plain list above the groups.
   */
  group?: string
  color?: string
  handler?: () => Promise<void> | void
  icon?: string
  path?: string
  priority?: number
  url?: string
}

/**
 * Quick menu (lightning button in the top bar): a grid of at most 12 tiles, each an icon with a label.
 * Apps register what they want reachable from everywhere (dictation, camera, meet, todos, chat …);
 * the runtime adds theme toggle and preferences. `handler` runs in place, `path` navigates.
 */
export interface QuickMenuItemExtension extends Extension {
  type: 'quickMenuItem'
  label: () => string
  icon: string
  iconFillType?: 'fill' | 'line' | 'none'
  handler?: () => Promise<void> | void
  path?: string
  priority?: number
  isVisible?: () => boolean
  /** highlighted tile, e.g. while a recording runs */
  isActive?: () => boolean
}

/**
 * Notification handler (bell): opens what an OpenDock notification (object_type `dock`) refers to.
 * The notification names plugin, kind and object id (e.g. chat / message / <room id>); the app that registered
 * for that plugin decides how to open it (e.g. the chat in the right sidebar). No web routes in notifications.
 */
export interface NotificationHandlerExtension extends Extension {
  type: 'notificationHandler'
  /** dApp plugin the handler is responsible for, e.g. "chat" */
  plugin: string
  /** kinds within the plugin; empty = all */
  kinds?: string[]
  open: (target: { plugin: string; kind: string; id: string }) => Promise<void> | void
}

/**
 * Folder vault engine - the scheme-specific crypto a plugin implements.
 *
 * Its `encryptPath`/`decryptPath` operate on paths RELATIVE to the vault root
 * (e.g. `"sub/x"`); the engine never deals with the vault root in a path. The
 * vault root lives only on the `vaultRoot` field (identity), and the full-path
 * conversion is done once, generically, by `encryptVaultPath`/`decryptVaultPath`
 * (web-pkg helpers) - so callers with FULL clear-text paths use those, not the
 * engine's relative methods directly.
 *
 * A single resource name is just a one-segment relative path, so callers that
 * have a bare name (the activity feed, the upload pipeline) also go through
 * `encryptPath`/`decryptPath`. That only works because names must encrypt
 * **independently of their position** in the tree (a name's ciphertext can't
 * depend on its parent path) - the activity feed hands us a name with no path,
 * so position-dependent name encryption could never be decrypted there. The
 * engine still decides *how* it encrypts a multi-segment path internally
 * (rclone-crypt does it per segment), it just can't make a name's ciphertext
 * depend on where the name sits.
 */
export interface FolderVaultEngine {
  /** Where this vault is rooted, for identity only (e.g. `/myvault.vault`, or `/` for a share-rooted vault). */
  vaultRoot: string
  /** Encrypt a vault-root-RELATIVE clear-text path, e.g. `"sub/x"` or a bare name `"q1.txt"`. Full paths: use `encryptVaultPath`. */
  encryptPath: (relativePath: string) => Promise<string>
  /** Decrypt a vault-root-RELATIVE encrypted path (or a bare encrypted name). Full paths: use `decryptVaultPath`. */
  decryptPath: (relativePath: string) => Promise<string>
  /**
   * Pipe a stream of encrypted bytes through the engine and get back a
   * stream of cleartext bytes. The engine is free to process the input
   * chunk-by-chunk or to buffer everything internally - callers must not
   * rely on either behaviour.
   */
  decryptContent: (encrypted: ReadableStream<Uint8Array>) => ReadableStream<Uint8Array>
  /**
   * Symmetric counterpart to decryptContent: pipe cleartext through the
   * engine and get back the encrypted byte stream that should land on the
   * server.
   */
  encryptContent: (plaintext: ReadableStream<Uint8Array>) => ReadableStream<Uint8Array>
  /**
   * Try to decrypt a sample encrypted segment to verify the key actually
   * matches the data on the server. Returns true if the decryption looks
   * like cleartext, false if it errored out or produced garbage.
   * Empty vaults can't be verified - callers should treat that case as
   * "trust the key" since there's nothing to disagree with yet.
   */
  verifyKey: (sampleEncryptedSegment: string) => Promise<boolean>
}

export interface FolderVaultClaim {
  /** Clear-text root of the claimed vault (e.g. `/myvault.vault`). */
  vaultRoot: string
  /**
   * Whether this scheme encrypts resource *names* on the server (both file and
   * folder names - schemes that encrypt one but not the other don't exist in
   * practice, so this stays a single flag), not just their content.
   * rclone-crypt does; a content-only scheme would not. Lets sync, engine-free
   * callers decide things like "a search hit below the root is ciphertext
   * gibberish, drop it" without unlocking the vault. When false, names below
   * the root are clear text and behave like any other resource.
   */
  encryptsNames: boolean
  /**
   * Optional route the UI should navigate to in order to unlock the vault
   * (passphrase prompt, hardware-token flow, …). The route handler is
   * expected to populate the folder-vault store and redirect back to
   * `query.redirectUrl` once it's done. If omitted, the vault is treated as
   * permanently locked from this layer's point of view.
   */
  unlockRoute?: RouteLocationNamedRaw
}

export interface FolderVaultExtension extends Extension {
  type: 'folderVault'
  /**
   * Resolve a vault engine for (space, path). Return null if this extension is
   * not responsible for the given location, or if it is but no usable
   * unlock state is available (the UI will surface this via claimsPath).
   *
   * Async on purpose: an engine may need to load and cache per-vault metadata
   * (e.g. an index/manifest file) before it can translate paths. rclone-crypt
   * resolves synchronously (passphrase-derived key) and just returns a
   * resolved promise. The cheap "is this a vault?" question stays synchronous
   * via `claimsPath`.
   */
  resolve: (space: SpaceResource, path: string) => Promise<FolderVaultEngine | null>
  /**
   * Indicate whether this extension manages the given (space, path) at all,
   * regardless of unlock state. Lets the UI redirect a locked vault to the
   * extension-defined unlock UI even when `resolve` returns null.
   */
  claimsPath: (space: SpaceResource, path: string) => FolderVaultClaim | null
}

export interface ResourceTransformerExtension extends Extension {
  type: 'resourceTransformer'
  transformResources(resources: Resource[]): Resource[]
}

export interface SortFieldModifierExtension extends Extension {
  type: 'sortFieldModifier'
  modifySortFields(fields: SortField[]): SortField[]
}

/**
 * An additional column of the resource table, shown after the name and before
 * the status column. The value is plain text, e.g. a metadata value read from
 * `resource.extraProps`.
 */
export interface ResourceTableColumn {
  /** unique field name; a sort field of the same name (sortFieldModifier) makes the column sortable */
  name: string
  title: string
  getValue: (resource: Resource) => string
  sortable?: boolean
  alignH?: 'left' | 'center' | 'right'
}

export interface ResourceTableColumnExtension extends Extension {
  type: 'resourceTableColumn'
  /**
   * Return the additional columns for the listed resources (all from the
   * same folder / listing). Return void/empty if this extension has no
   * columns for them.
   */
  getColumns: (context: { resources: Resource[]; space?: SpaceResource }) => ResourceTableColumn[] | void
}

export interface ResourceIndicatorExtension extends Extension {
  type: 'resourceIndicator'
  /**
   * Return zero or more status indicators for the resource. Return void/empty
   * if this extension does not want to render anything for it.
   */
  getResourceIndicators: (resource: Resource) => ResourceIndicator[] | void
}

export type ExtensionPoint<T extends Extension> = {
  id: string
  extensionType: ExtensionType
  multiple?: boolean
  defaultExtensionId?: string
  userPreference?: {
    label: string
    description?: string
    type?: 'select' | 'checkbox'
  }
}
