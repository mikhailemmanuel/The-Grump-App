import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  addFolder, deleteChat, deleteFolder, moveChat, openChat, renameChat, updateFolder, usePlans, type Chat, type Folder,
} from '../../lib/planStore';
import { colors, serif } from '../../lib/theme';

/** Every saved plan, in folders. Rendered only while it is open. */
export default function PlansDrawer({ onClose }: { onClose: () => void }) {
  const { chats, folders, activeId } = usePlans();
  // Ids of the row whose menu is open, whose name is being edited, and whose delete needs a second tap.
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const toggleMenu = (id: string) => {
    setMenuId(menuId === id ? null : id);
    setDeletingId(null);
  };
  const startRename = (id: string) => {
    setMenuId(null);
    setRenamingId(id);
  };

  const chatRow = (chat: Chat) => {
    const move = (folderId: string | null) => {
      moveChat(chat.id, folderId);
      setMenuId(null);
    };
    return (
      <View key={chat.id}>
        {renamingId === chat.id ? (
          <NameInput
            initial={chat.title}
            onDone={(title) => { renameChat(chat.id, title); setRenamingId(null); }}
          />
        ) : (
          <View style={[styles.row, chat.id === activeId && styles.rowActive]}>
            <TouchableOpacity
              style={styles.rowMain}
              onPress={() => { openChat(chat.id); onClose(); }}
              accessibilityRole="button"
              aria-current={chat.id === activeId ? 'true' : undefined}
            >
              <Text style={styles.rowTitle} numberOfLines={1}>{chat.title}</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {[chat.city, chat.route ? 'route ready' : 'draft'].filter(Boolean).join(' · ')}
              </Text>
            </TouchableOpacity>
            <MoreButton label={`Options for ${chat.title}`} onPress={() => toggleMenu(chat.id)} />
          </View>
        )}
        {menuId === chat.id && (
          <View style={styles.menu}>
            <MenuButton label="Rename" onPress={() => startRename(chat.id)} />
            {folders.filter((f) => f.id !== chat.folderId).map((f) => (
              <MenuButton key={f.id} label={`Move to ${f.name}`} onPress={() => move(f.id)} />
            ))}
            {chat.folderId && <MenuButton label="Take out of folder" onPress={() => move(null)} />}
            {deletingId === chat.id
              ? <MenuButton label="Delete for good?" danger onPress={() => deleteChat(chat.id)} />
              : <MenuButton label="Delete" onPress={() => setDeletingId(chat.id)} />}
          </View>
        )}
      </View>
    );
  };

  const folderBlock = (folder: Folder) => {
    const inside = chats.filter((c) => c.folderId === folder.id);
    return (
      <View key={folder.id} style={styles.folder}>
        {renamingId === folder.id ? (
          <NameInput
            initial={folder.name}
            onDone={(name) => {
              if (name.trim()) updateFolder(folder.id, { name: name.trim() });
              setRenamingId(null);
            }}
          />
        ) : (
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.rowMain, styles.folderHead]}
              onPress={() => updateFolder(folder.id, { collapsed: !folder.collapsed })}
              accessibilityRole="button"
              aria-expanded={!folder.collapsed}
            >
              <Ionicons name={folder.collapsed ? 'chevron-forward' : 'chevron-down'} size={14} color={colors.inkSoft} />
              <Text style={styles.folderName} numberOfLines={1}>{folder.name}</Text>
              <Text style={styles.rowSub}>{inside.length}</Text>
            </TouchableOpacity>
            <MoreButton label={`Options for folder ${folder.name}`} onPress={() => toggleMenu(folder.id)} />
          </View>
        )}
        {menuId === folder.id && (
          <View style={styles.menu}>
            <MenuButton label="Rename" onPress={() => startRename(folder.id)} />
            <MenuButton label="Remove folder, keep plans" onPress={() => deleteFolder(folder.id)} />
          </View>
        )}
        {!folder.collapsed && (
          <View style={styles.folderItems}>
            {inside.length ? inside.map(chatRow) : <Text style={styles.folderEmpty}>Empty. Move a plan here from its ⋯ menu.</Text>}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close your plans" />
      <View style={styles.panel}>
        <View style={styles.head}>
          <Text style={styles.title}>Your plans</Text>
          <TouchableOpacity style={styles.headButton} onPress={() => startRename(addFolder())} accessibilityRole="button">
            <Text style={styles.headButtonText}>+ Folder</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headButton}
            onPress={() => { openChat(null); onClose(); }}
            accessibilityRole="button"
          >
            <Text style={styles.headButtonText}>+ Plan</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {folders.map(folderBlock)}
          {chats.filter((c) => !folders.some((f) => f.id === c.folderId)).map(chatRow)}
          {!chats.length && !folders.length && (
            <Text style={styles.empty}>No plans yet. Send a message and it saves here.</Text>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

function MoreButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.more} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name="ellipsis-horizontal" size={18} color={colors.inkSoft} />
    </TouchableOpacity>
  );
}

function MenuButton({ label, danger, onPress }: { label: string; danger?: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.menuButton, danger && styles.menuDanger]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[styles.menuText, danger && styles.menuDangerText]}>{label}</Text>
    </TouchableOpacity>
  );
}

function NameInput({ initial, onDone }: { initial: string; onDone: (name: string) => void }) {
  const [name, setName] = useState(initial);
  return (
    <TextInput
      style={styles.nameInput}
      value={name}
      onChangeText={setName}
      // Enter leaves the field, so blur is the one place that saves.
      onBlur={() => onDone(name)}
      maxLength={60}
      autoFocus
      selectTextOnFocus
      accessibilityLabel="Name"
    />
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.34)' },
  panel: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width: '84%', maxWidth: 340,
    backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.line,
  },
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 6, padding: 14,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  title: { flex: 1, fontFamily: serif, fontSize: 18, fontWeight: '600', color: colors.ink },
  headButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10 },
  headButtonText: { fontSize: 12.5, fontWeight: '600', color: colors.pine },
  list: { padding: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 10 },
  rowActive: { backgroundColor: colors.pineTint },
  rowMain: { flex: 1, minWidth: 0, paddingVertical: 9, paddingLeft: 9 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 11.5, color: colors.inkSoft, marginTop: 1 },
  more: { padding: 10 },
  menu: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 9, paddingTop: 2, paddingBottom: 9 },
  menuButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 7, paddingVertical: 7, paddingHorizontal: 10 },
  menuText: { fontSize: 12, fontWeight: '600', color: colors.inkSoft },
  menuDanger: { borderColor: colors.danger },
  menuDangerText: { color: colors.danger },
  folder: { marginBottom: 4 },
  folderHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  folderName: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.inkSoft },
  folderItems: { marginLeft: 15, paddingLeft: 6, borderLeftWidth: 1, borderLeftColor: colors.line },
  folderEmpty: { fontSize: 12, color: colors.inkSoft, padding: 8 },
  nameInput: {
    // 16px keeps iOS browsers from zooming in on focus.
    fontSize: 16, color: colors.ink, borderWidth: 1, borderColor: colors.pine, borderRadius: 8,
    paddingVertical: 7, paddingHorizontal: 9, marginVertical: 3,
  },
  empty: { textAlign: 'center', color: colors.inkSoft, fontSize: 13, paddingVertical: 30, paddingHorizontal: 16 },
});
