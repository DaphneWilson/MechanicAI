import { useState, useEffect, useCallback } from 'react';
import { collection, query, where, orderBy, onSnapshot, setDoc, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { ChatSession, ChatMessage } from '../types';

export function useChat(userId: string | undefined) {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setChats([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('userId', '==', userId),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatSession));
      setChats(chatList);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => unsubscribe();
  }, [userId]);

  useEffect(() => {
    if (!currentChatId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'chats', currentChatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messageList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage));
      setMessages(messageList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${currentChatId}/messages`);
    });

    return () => unsubscribe();
  }, [currentChatId]);

  const createChat = async (title: string = 'New Repair Session') => {
    if (!userId) return null;
    try {
      const docRef = doc(collection(db, 'chats'));
      const id = docRef.id;
      await setDoc(docRef, {
        id,
        userId,
        title,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCurrentChatId(id);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'chats');
      return null;
    }
  };

  const addMessage = async (chatId: string, role: 'user' | 'model', content: string, metadata?: any) => {
    try {
      const docRef = doc(collection(db, 'chats', chatId, 'messages'));
      const id = docRef.id;
      
      // Sanitize metadata to remove undefined values
      let sanitizedMetadata = metadata || null;
      if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
        sanitizedMetadata = Object.fromEntries(
          Object.entries(metadata).filter(([_, v]) => v !== undefined)
        );
      }

      await setDoc(docRef, {
        id,
        chatId,
        role,
        content,
        createdAt: serverTimestamp(),
        metadata: sanitizedMetadata,
      });
      await updateDoc(doc(db, 'chats', chatId), {
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chats/${chatId}/messages`);
    }
  };

  const deleteChat = async (chatId: string) => {
    try {
      await deleteDoc(doc(db, 'chats', chatId));
      if (currentChatId === chatId) setCurrentChatId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chats/${chatId}`);
    }
  };

  return { chats, currentChatId, setCurrentChatId, messages, loading, createChat, addMessage, deleteChat };
}
