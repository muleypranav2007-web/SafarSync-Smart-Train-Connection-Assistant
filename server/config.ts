import type { AwsServiceStatus, DataMode } from './types.ts';

export interface AppConfig {
  port: number;
  dataMode: DataMode;
  awsRegion: string;
  dynamoJourneysTable: string;
  dynamoNotificationsTable: string;
  lambdaFunctionName: string;
  eventBridgeRuleName: string;
  snsTopicArn: string;
  storeFilePath: string;
}

export function loadConfig(): AppConfig {
  const requestedMode = (process.env.DATA_MODE ?? 'demo').toLowerCase();
  const hasAwsTarget = Boolean(
    process.env.AWS_REGION &&
      process.env.DYNAMODB_JOURNEYS_TABLE &&
      process.env.SNS_TOPIC_ARN
  );
  // Automatically stay in demo mode unless AWS mode is explicitly selected and configured.
  const dataMode: DataMode = requestedMode === 'aws' && hasAwsTarget ? 'aws' : 'demo';

  return {
    port: Number(process.env.PORT ?? 3000),
    dataMode,
    awsRegion: process.env.AWS_REGION || 'ap-south-1',
    dynamoJourneysTable: process.env.DYNAMODB_JOURNEYS_TABLE || 'safarsync-journeys',
    dynamoNotificationsTable:
      process.env.DYNAMODB_NOTIFICATIONS_TABLE || 'safarsync-notifications',
    lambdaFunctionName: process.env.LAMBDA_FUNCTION_NAME || 'safarsync-risk-evaluator',
    eventBridgeRuleName: process.env.EVENTBRIDGE_RULE_NAME || 'safarsync-connection-monitor',
    snsTopicArn:
      process.env.SNS_TOPIC_ARN || 'arn:aws:sns:ap-south-1:000000000000:safarsync-alerts',
    storeFilePath: 'data/safarsync-store.json',
  };
}

export function buildAwsServicesStatus(config: AppConfig): AwsServiceStatus[] {
  const isAws = config.dataMode === 'aws';
  return [
    {
      service: 'EventBridge',
      role: 'Scheduled connection monitoring',
      mode: config.dataMode,
      providerLabel: isAws ? 'Amazon EventBridge' : 'Local EventBridge Simulator',
      resourceName: config.eventBridgeRuleName,
      readyForAws: true,
      details: isAws
        ? `Scheduled rule active in ${config.awsRegion}`
        : 'Runs scheduled risk sweeps locally with identical payload contract.',
    },
    {
      service: 'Lambda',
      role: 'Connection risk calculation engine',
      mode: config.dataMode,
      providerLabel: isAws ? 'AWS Lambda' : 'Local Lambda Handler',
      resourceName: config.lambdaFunctionName,
      readyForAws: true,
      details: 'Pure event-in/result-out handler evaluating delays, transfer walk, and fog buffer.',
    },
    {
      service: 'DynamoDB',
      role: 'Journey & alert persistence',
      mode: config.dataMode,
      providerLabel: isAws ? 'Amazon DynamoDB' : 'Local DynamoDB-Compatible Store',
      resourceName: config.dynamoJourneysTable,
      readyForAws: true,
      details: isAws
        ? `Table bound in ${config.awsRegion}`
        : 'Persists journeys and notifications locally in JSON store until AWS table is linked.',
    },
    {
      service: 'SNS',
      role: 'Multi-channel passenger alerts',
      mode: config.dataMode,
      providerLabel: isAws ? 'Amazon SNS' : 'Local SNS Dispatcher',
      resourceName: config.snsTopicArn.split(':').pop() || 'safarsync-alerts',
      readyForAws: true,
      details: isAws
        ? 'Publishing to configured SNS topic ARN.'
        : 'Records simulated SMS, email, and push alerts with delivery receipts.',
    },
  ];
}
