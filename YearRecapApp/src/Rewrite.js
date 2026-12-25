import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BODY_BOLD, BODY, CREAM, Glass, HEAVY, INK } from './parts';

// Lets you fix what the AI wrote. It sits at the top so the keyboard never covers it.
export default function Rewrite({ chapter, k, onSave, onCancel }) {
  const [title, setTitle] = useState(chapter.name);
  const [text, setText] = useState(chapter.say);
  const ready = title.trim() && text.trim();
  const box = [s.box, { fontSize: 17 * k, borderRadius: 14 * k, padding: 12 * k }];
  return (
    <View style={[StyleSheet.absoluteFill, s.shade]} accessibilityViewIsModal>
      <Glass strong radius={26 * k} style={{ position: 'absolute', top: 84 * k, left: 20 * k, right: 20 * k, padding: 18 * k, gap: 8 * k }}>
        <Text style={[s.label, { fontSize: 15 * k }]}>Title</Text>
        <TextInput accessibilityLabel="Title" value={title} onChangeText={setTitle} maxLength={40} style={box} />
        <Text style={[s.label, { fontSize: 15 * k, marginTop: 4 * k }]}>What happened</Text>
        <TextInput accessibilityLabel="What happened" value={text} onChangeText={setText} maxLength={130} multiline style={[box, { height: 104 * k, textAlignVertical: 'top' }]} />
        <View style={[s.row, { gap: 10 * k, marginTop: 6 * k }]}>
          <Pressable accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [s.button, { height: 48 * k, opacity: pressed ? 0.6 : 1 }]}><Text style={[s.label, { fontSize: 16 * k }]}>Cancel</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={!ready} onPress={() => onSave({ title: title.trim(), text: text.trim().replace(/\s+/g, ' ') })} style={({ pressed }) => [s.button, s.main, { height: 48 * k, borderRadius: 24 * k, opacity: !ready ? 0.45 : pressed ? 0.8 : 1 }]}><Text style={[s.mainText, { fontSize: 20 * k, lineHeight: 28 * k }]}>Save</Text></Pressable>
        </View>
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  shade: { backgroundColor: 'rgba(12,12,11,0.6)' },
  label: { fontFamily: BODY_BOLD, color: CREAM },
  // The position keeps the text above the glass in the PC preview.
  box: { position: 'relative', zIndex: 1, fontFamily: BODY, color: CREAM, backgroundColor: 'rgba(12,12,11,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.34)' },
  row: { flexDirection: 'row' },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  main: { backgroundColor: CREAM },
  mainText: { fontFamily: HEAVY, color: INK },
});
