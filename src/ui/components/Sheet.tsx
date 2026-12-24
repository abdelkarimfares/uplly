import React, { useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GUTTER, T } from '../theme';
import { Close } from './Form';

type Props = { title: string; closeLabel?: string; onClose: () => void; footer: React.ReactNode; children: React.ReactNode };

/** Panneau qui monte du bas : titre et croix, contenu qui défile, barre fixe. Se ferme aussi en touchant le fond ou en glissant l'en-tête. */
export default function Sheet({ title, closeLabel, onClose, footer, children }: Props) {
  const y = useRef(new Animated.Value(0)).current;
  const quit = useRef(onClose);
  quit.current = onClose;
  const back = () => Animated.spring(y, { toValue: 0, bounciness: 0, useNativeDriver: false }).start();
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => { back(); if (g.dy > 90) quit.current(); },
    onPanResponderTerminate: back,
  }));
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: T.ink, opacity: 0.45 }]} />
        <Animated.View accessibilityViewIsModal style={{ maxHeight: '90%', backgroundColor: T.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, transform: [{ translateY: y }] }}>
          <View {...pan.panHandlers} style={{ paddingHorizontal: GUTTER, paddingTop: 10 }}>
            <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: T.line }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
              <Text accessibilityRole="header" style={{ flex: 1, fontSize: 20, lineHeight: 25, fontWeight: '800', color: T.ink }}>{title}</Text>
              <Close label={closeLabel} onPress={onClose} />
            </View>
          </View>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 16 }}>{children}</ScrollView>
          {footer}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
