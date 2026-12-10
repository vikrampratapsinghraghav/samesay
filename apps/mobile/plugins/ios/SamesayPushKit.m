// Rings Samesay calls when the app is closed or the phone is locked (docs/adr/0004-callkit-voip-push.md).
// Owns the PushKit registry from launch, passes the VoIP token to JS (react-native-voip-push-notification)
// and reports EVERY VoIP push to CallKit before returning: iOS ends apps that don't, and after a few
// misses stops delivering VoIP pushes at all. Added to the Xcode project by plugins/with-calls.js.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <PushKit/PushKit.h>
#import <RNCallKeep/RNCallKeep.h>
#import <RNVoipPushNotification/RNVoipPushNotificationManager.h>

// CXCallEndedReasonRemoteEnded, as RNCallKeep numbers it.
static const int SamesayEndedRemotely = 2;

@interface SamesayPushKit : NSObject <PKPushRegistryDelegate>
@property (nonatomic, strong) PKPushRegistry *registry;
@end

@implementation SamesayPushKit

static SamesayPushKit *sharedPushKit;

+ (void)load
{
  // Runs on every launch, including a launch in the background to deliver a VoIP push.
  [[NSNotificationCenter defaultCenter] addObserverForName:UIApplicationDidFinishLaunchingNotification
                                                    object:nil
                                                     queue:[NSOperationQueue mainQueue]
                                                usingBlock:^(NSNotification *note) {
    if (sharedPushKit != nil) return;
    sharedPushKit = [SamesayPushKit new];
    [sharedPushKit start];
  }];
}

- (void)start
{
  [RNCallKeep setup:@{
    @"appName": @"Samesay",
    @"supportsVideo": @YES,
    @"maximumCallGroups": @1,
    @"maximumCallsPerCallGroup": @1,
    @"includesCallsInRecents": @NO,
  }];
  self.registry = [[PKPushRegistry alloc] initWithQueue:dispatch_get_main_queue()];
  self.registry.delegate = self;
  self.registry.desiredPushTypes = [NSSet setWithObject:PKPushTypeVoIP];
}

- (void)pushRegistry:(PKPushRegistry *)registry
    didUpdatePushCredentials:(PKPushCredentials *)credentials
                     forType:(PKPushType)type
{
  [RNVoipPushNotificationManager didUpdatePushCredentials:credentials forType:(NSString *)type];
}

- (void)pushRegistry:(PKPushRegistry *)registry didInvalidatePushTokenForType:(PKPushType)type
{
  [RNVoipPushNotificationManager didInvalidatePushTokenForType:(NSString *)type];
}

static NSString *SamesayString(id value)
{
  return [value isKindOfClass:[NSString class]] ? (NSString *)value : nil;
}

- (void)pushRegistry:(PKPushRegistry *)registry
    didReceiveIncomingPushWithPayload:(PKPushPayload *)payload
                              forType:(PKPushType)type
                withCompletionHandler:(void (^)(void))completion
{
  // The payload is untrusted: only these string fields are read (backend push-ringer.ts).
  NSDictionary *data = payload.dictionaryPayload;
  NSString *event = SamesayString(data[@"event"]);
  NSString *callerName = SamesayString(data[@"callerName"]) ?: @"Samesay";
  BOOL video = [SamesayString(data[@"type"]) isEqualToString:@"video"];
  NSUUID *parsed = [[NSUUID alloc] initWithUUIDString:SamesayString(data[@"callId"]) ?: @""];
  BOOL ring = parsed != nil && [event isEqualToString:@"ring"];
  NSString *uuid = (parsed ?: [NSUUID UUID]).UUIDString.lowercaseString;

  // Let JS know too (it fetches the call and keeps CallKit in step with the backend).
  [RNVoipPushNotificationManager didReceiveIncomingPushWithPayload:payload forType:(NSString *)type];

  if (!ring && [RNCallKeep isCallActive:uuid]) {
    // Answered on another phone, or the caller hung up: stop this phone ringing.
    [RNCallKeep endCallWithUUID:uuid reason:SamesayEndedRemotely];
    completion();
    return;
  }

  [RNCallKeep reportNewIncomingCall:uuid
                             handle:callerName
                         handleType:@"generic"
                           hasVideo:video
                localizedCallerName:callerName
                    supportsHolding:NO
                       supportsDTMF:NO
                   supportsGrouping:NO
                 supportsUngrouping:NO
                        fromPushKit:YES
                            payload:data
              withCompletionHandler:^{
    // A stop for a call that isn't ringing here still had to be reported; end it at once.
    if (!ring) [RNCallKeep endCallWithUUID:uuid reason:SamesayEndedRemotely];
    completion();
  }];
}

@end
