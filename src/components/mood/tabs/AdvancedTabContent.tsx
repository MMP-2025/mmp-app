import React from 'react';
import { TabsContent } from '@/components/ui/tabs';
import MoodCorrelationTracker from '../MoodCorrelationTracker';
import AIInsights from '../../personalization/AIInsights';
interface WeatherData {
  condition: 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';
  temperature: number;
  humidity: number;
  location: string;
}
interface MoodEntry {
  id: string;
  mood: string;
  intensity: number;
  note: string;
  timestamp: number;
  date: string;
  factors: string[];
  location?: string;
  weather?: WeatherData;
  sleepHours?: number;
  exercise?: boolean;
}
interface AdvancedTabContentProps {
  moodHistory: MoodEntry[];
  userBehavior: any;
}
const AdvancedTabContent: React.FC<AdvancedTabContentProps> = ({
  moodHistory,
  userBehavior
}) => {
  return <>
      <TabsContent value="correlations">
        <MoodCorrelationTracker moodHistory={moodHistory} />
      </TabsContent>

      <TabsContent value="insights">
        <AIInsights moodHistory={moodHistory} userBehavior={userBehavior} />
      </TabsContent>

    </>;
};
export default AdvancedTabContent;