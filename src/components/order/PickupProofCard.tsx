import React, { useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch } from 'react-redux';
import Card from '../ui/Card';
import { useTheme } from '../../theme/ThemeContext';
import { showToast } from '../../store/slices/uiSlice';

interface PickupProofCardProps {
  editable?: boolean;
  remark: string;
  images: string[];
  onChangeRemark?: (text: string) => void;
  onChangeImages?: (images: string[]) => void;
}

export default function PickupProofCard({
  editable = false,
  remark,
  images,
  onChangeRemark,
  onChangeImages,
}: PickupProofCardProps) {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  if (!editable && !remark?.trim() && (!images || images.length === 0)) {
    return null;
  }

  const handlePickImages = async () => {
    const remaining = 5 - images.length;
    if (remaining <= 0) {
      dispatch(showToast({ type: 'warning', message: 'Maximum 5 pickup photos allowed' }));
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      dispatch(showToast({ type: 'warning', message: 'Gallery permission is required to upload photos' }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      base64: true,
      quality: 0.6,
    });

    if (result.canceled || !result.assets?.length) return;

    const picked = result.assets
      .map((a) => (a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : a.uri))
      .filter(Boolean);

    onChangeImages?.([...images, ...picked].slice(0, 5));
  };

  const handleRemoveImage = (idx: number) => {
    onChangeImages?.(images.filter((_, i) => i !== idx));
  };

  return (
    <>
      <Card style={{ marginTop: 16 }} padding="medium">
        <View style={styles.headerRow}>
          <Ionicons name="camera-outline" size={18} color={theme.colors.primary} />
          <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginLeft: 8, flex: 1 }]}>
            Pickup Remark & Photos
          </Text>
          {editable ? (
            <TouchableOpacity
              onPress={handlePickImages}
              activeOpacity={0.75}
              style={[styles.addBtn, { backgroundColor: theme.colors.primaryBg, borderColor: theme.colors.primary }]}
            >
              <Ionicons name="images-outline" size={15} color={theme.colors.primary} />
              <Text style={[styles.addBtnText, { color: theme.colors.primary }]}>Add Photos</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {editable ? (
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.inputBg,
                borderColor: theme.colors.border,
                color: theme.colors.textPrimary,
              },
            ]}
            placeholder="Add pickup remark (e.g., stain noted, count verified)..."
            placeholderTextColor={theme.colors.textMuted}
            value={remark}
            onChangeText={onChangeRemark}
            maxLength={500}
            multiline
          />
        ) : remark?.trim() ? (
          <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, lineHeight: 20 }]}>
            {remark}
          </Text>
        ) : null}

        {images.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbRow}>
            {images.map((uri, idx) => (
              <View key={`${idx}-${uri.slice(0, 24)}`} style={styles.thumbWrap}>
                <TouchableOpacity activeOpacity={0.85} onPress={() => setPreviewUri(uri)}>
                  <Image source={{ uri }} style={[styles.thumb, { borderColor: theme.colors.border }]} />
                </TouchableOpacity>
                {editable ? (
                  <TouchableOpacity
                    onPress={() => handleRemoveImage(idx)}
                    style={[styles.removeBtn, { backgroundColor: theme.colors.error }]}
                  >
                    <Ionicons name="close" size={12} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : editable ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 8 }]}>
            Optional: attach up to 5 photos at pickup
          </Text>
        ) : null}
      </Card>

      <Modal visible={Boolean(previewUri)} transparent animationType="fade" onRequestClose={() => setPreviewUri(null)}>
        <TouchableOpacity style={styles.previewBackdrop} activeOpacity={1} onPress={() => setPreviewUri(null)}>
          <TouchableOpacity style={styles.previewClose} onPress={() => setPreviewUri(null)}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  addBtnText: { fontSize: 12, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, minHeight: 48 },
  thumbRow: { gap: 10, marginTop: 12 },
  thumbWrap: { position: 'relative' },
  thumb: { width: 76, height: 76, borderRadius: 12, borderWidth: 1 },
  removeBtn: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  previewBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  previewClose: { position: 'absolute', top: 48, right: 20, padding: 8, zIndex: 10 },
  previewImage: { width: '100%', height: '80%' },
});
