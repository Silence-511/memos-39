package v1

import (
	"context"
	"fmt"
	"strings"

	"github.com/pkg/errors"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/emptypb"

	"github.com/usememos/memos/internal/util"
	v1pb "github.com/usememos/memos/proto/gen/api/v1"
	storepb "github.com/usememos/memos/proto/gen/store"
	"github.com/usememos/memos/store"
)

func (s *APIV1Service) extractUserAndMemoTemplateIDFromName(ctx context.Context, name string) (*store.User, string, error) {
	parts := strings.Split(name, "/")
	if len(parts) != 4 || parts[0] != "users" || parts[2] != "memoTemplates" {
		return nil, "", errors.Errorf("invalid memo template name format: %s", name)
	}

	user, err := ResolveUserByName(ctx, s.Store, BuildUserName(parts[1]))
	if err != nil {
		return nil, "", err
	}
	if user == nil {
		return nil, "", errors.Errorf("user not found: %s", parts[1])
	}

	memoTemplateID := parts[3]
	if memoTemplateID == "" {
		return nil, "", errors.Errorf("empty memo template ID in name: %s", name)
	}

	return user, memoTemplateID, nil
}

func constructMemoTemplateName(username string, memoTemplateID string) string {
	return fmt.Sprintf("%s/memoTemplates/%s", BuildUserName(username), memoTemplateID)
}

func convertMemoTemplateToAPI(username string, memoTemplate *storepb.MemoTemplatesUserSetting_MemoTemplate, defaultMemoTemplateID string) *v1pb.MemoTemplate {
	return &v1pb.MemoTemplate{
		Name:      constructMemoTemplateName(username, memoTemplate.GetId()),
		Title:     memoTemplate.GetTitle(),
		Content:   memoTemplate.GetContent(),
		IsDefault: memoTemplate.GetId() == defaultMemoTemplateID,
	}
}

func (s *APIV1Service) ListMemoTemplates(ctx context.Context, request *v1pb.ListMemoTemplatesRequest) (*v1pb.ListMemoTemplatesResponse, error) {
	user, err := ResolveUserByName(ctx, s.Store, request.Parent)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid user name: %v", err)
	}
	if user == nil {
		return nil, status.Errorf(codes.NotFound, "user not found")
	}
	userID := user.ID

	currentUser, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get current user: %v", err)
	}
	if currentUser == nil || currentUser.ID != userID {
		return nil, status.Errorf(codes.PermissionDenied, "permission denied")
	}

	userSetting, err := s.Store.GetUserSetting(ctx, &store.FindUserSetting{
		UserID: &userID,
		Key:    storepb.UserSetting_MEMO_TEMPLATES,
	})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user setting: %v", err)
	}
	if userSetting == nil {
		return &v1pb.ListMemoTemplatesResponse{
			MemoTemplates: []*v1pb.MemoTemplate{},
		}, nil
	}

	memoTemplatesUserSetting := userSetting.GetMemoTemplates()
	memoTemplates := []*v1pb.MemoTemplate{}
	for _, memoTemplate := range memoTemplatesUserSetting.GetMemoTemplates() {
		memoTemplates = append(memoTemplates, convertMemoTemplateToAPI(user.Username, memoTemplate, memoTemplatesUserSetting.GetDefaultMemoTemplateId()))
	}

	return &v1pb.ListMemoTemplatesResponse{
		MemoTemplates: memoTemplates,
	}, nil
}

func (s *APIV1Service) GetMemoTemplate(ctx context.Context, request *v1pb.GetMemoTemplateRequest) (*v1pb.MemoTemplate, error) {
	user, memoTemplateID, err := s.extractUserAndMemoTemplateIDFromName(ctx, request.Name)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid memo template name: %v", err)
	}
	userID := user.ID

	currentUser, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get current user: %v", err)
	}
	if currentUser == nil || currentUser.ID != userID {
		return nil, status.Errorf(codes.PermissionDenied, "permission denied")
	}

	userSetting, err := s.Store.GetUserSetting(ctx, &store.FindUserSetting{
		UserID: &userID,
		Key:    storepb.UserSetting_MEMO_TEMPLATES,
	})
	if err != nil {
		return nil, err
	}
	if userSetting == nil {
		return nil, status.Errorf(codes.NotFound, "memo template not found")
	}

	memoTemplatesUserSetting := userSetting.GetMemoTemplates()
	for _, memoTemplate := range memoTemplatesUserSetting.GetMemoTemplates() {
		if memoTemplate.GetId() == memoTemplateID {
			return convertMemoTemplateToAPI(user.Username, memoTemplate, memoTemplatesUserSetting.GetDefaultMemoTemplateId()), nil
		}
	}

	return nil, status.Errorf(codes.NotFound, "memo template not found")
}

func (s *APIV1Service) CreateMemoTemplate(ctx context.Context, request *v1pb.CreateMemoTemplateRequest) (*v1pb.MemoTemplate, error) {
	user, err := ResolveUserByName(ctx, s.Store, request.Parent)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid user name: %v", err)
	}
	if user == nil {
		return nil, status.Errorf(codes.NotFound, "user not found")
	}
	userID := user.ID

	currentUser, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get current user: %v", err)
	}
	if currentUser == nil || currentUser.ID != userID {
		return nil, status.Errorf(codes.PermissionDenied, "permission denied")
	}

	newMemoTemplate := &storepb.MemoTemplatesUserSetting_MemoTemplate{
		Id:      util.GenUUID(),
		Title:   request.MemoTemplate.GetTitle(),
		Content: request.MemoTemplate.GetContent(),
	}
	if newMemoTemplate.Title == "" {
		return nil, status.Errorf(codes.InvalidArgument, "title is required")
	}
	if newMemoTemplate.Content == "" {
		return nil, status.Errorf(codes.InvalidArgument, "content is required")
	}
	if request.ValidateOnly {
		return convertMemoTemplateToAPI(user.Username, newMemoTemplate, ""), nil
	}

	userSetting, err := s.Store.GetUserSetting(ctx, &store.FindUserSetting{
		UserID: &userID,
		Key:    storepb.UserSetting_MEMO_TEMPLATES,
	})
	if err != nil {
		return nil, err
	}
	if userSetting == nil {
		userSetting = &storepb.UserSetting{
			UserId: userID,
			Key:    storepb.UserSetting_MEMO_TEMPLATES,
			Value: &storepb.UserSetting_MemoTemplates{
				MemoTemplates: &storepb.MemoTemplatesUserSetting{
					MemoTemplates: []*storepb.MemoTemplatesUserSetting_MemoTemplate{},
				},
			},
		}
	}
	memoTemplatesUserSetting := userSetting.GetMemoTemplates()
	memoTemplates := memoTemplatesUserSetting.GetMemoTemplates()
	memoTemplates = append(memoTemplates, newMemoTemplate)
	memoTemplatesUserSetting.MemoTemplates = memoTemplates

	userSetting.Value = &storepb.UserSetting_MemoTemplates{
		MemoTemplates: memoTemplatesUserSetting,
	}

	_, err = s.Store.UpsertUserSetting(ctx, userSetting)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to upsert user setting: %v", err)
	}

	return convertMemoTemplateToAPI(user.Username, newMemoTemplate, memoTemplatesUserSetting.GetDefaultMemoTemplateId()), nil
}

func (s *APIV1Service) UpdateMemoTemplate(ctx context.Context, request *v1pb.UpdateMemoTemplateRequest) (*v1pb.MemoTemplate, error) {
	user, memoTemplateID, err := s.extractUserAndMemoTemplateIDFromName(ctx, request.MemoTemplate.Name)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid memo template name: %v", err)
	}
	userID := user.ID

	currentUser, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get current user: %v", err)
	}
	if currentUser == nil || currentUser.ID != userID {
		return nil, status.Errorf(codes.PermissionDenied, "permission denied")
	}
	if request.UpdateMask == nil || len(request.UpdateMask.Paths) == 0 {
		return nil, status.Errorf(codes.InvalidArgument, "update mask is required")
	}

	userSetting, err := s.Store.GetUserSetting(ctx, &store.FindUserSetting{
		UserID: &userID,
		Key:    storepb.UserSetting_MEMO_TEMPLATES,
	})
	if err != nil {
		return nil, err
	}
	if userSetting == nil {
		return nil, status.Errorf(codes.NotFound, "memo template not found")
	}

	memoTemplatesUserSetting := userSetting.GetMemoTemplates()
	memoTemplates := memoTemplatesUserSetting.GetMemoTemplates()
	var foundMemoTemplate *storepb.MemoTemplatesUserSetting_MemoTemplate
	newMemoTemplates := make([]*storepb.MemoTemplatesUserSetting_MemoTemplate, 0, len(memoTemplates))
	for _, memoTemplate := range memoTemplates {
		if memoTemplate.GetId() == memoTemplateID {
			foundMemoTemplate = memoTemplate
			for _, field := range request.UpdateMask.Paths {
				if field == "title" {
					if request.MemoTemplate.GetTitle() == "" {
						return nil, status.Errorf(codes.InvalidArgument, "title is required")
					}
					memoTemplate.Title = request.MemoTemplate.GetTitle()
				} else if field == "content" {
					if request.MemoTemplate.GetContent() == "" {
						return nil, status.Errorf(codes.InvalidArgument, "content is required")
					}
					memoTemplate.Content = request.MemoTemplate.GetContent()
				} else if field == "is_default" {
					if request.MemoTemplate.GetIsDefault() {
						memoTemplatesUserSetting.DefaultMemoTemplateId = memoTemplateID
					} else if memoTemplatesUserSetting.GetDefaultMemoTemplateId() == memoTemplateID {
						memoTemplatesUserSetting.DefaultMemoTemplateId = ""
					}
				}
			}
		}
		newMemoTemplates = append(newMemoTemplates, memoTemplate)
	}

	if foundMemoTemplate == nil {
		return nil, status.Errorf(codes.NotFound, "memo template not found")
	}

	memoTemplatesUserSetting.MemoTemplates = newMemoTemplates
	userSetting.Value = &storepb.UserSetting_MemoTemplates{
		MemoTemplates: memoTemplatesUserSetting,
	}
	_, err = s.Store.UpsertUserSetting(ctx, userSetting)
	if err != nil {
		return nil, err
	}

	return convertMemoTemplateToAPI(user.Username, foundMemoTemplate, memoTemplatesUserSetting.GetDefaultMemoTemplateId()), nil
}

func (s *APIV1Service) DeleteMemoTemplate(ctx context.Context, request *v1pb.DeleteMemoTemplateRequest) (*emptypb.Empty, error) {
	user, memoTemplateID, err := s.extractUserAndMemoTemplateIDFromName(ctx, request.Name)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid memo template name: %v", err)
	}
	userID := user.ID

	currentUser, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get current user: %v", err)
	}
	if currentUser == nil || currentUser.ID != userID {
		return nil, status.Errorf(codes.PermissionDenied, "permission denied")
	}

	userSetting, err := s.Store.GetUserSetting(ctx, &store.FindUserSetting{
		UserID: &userID,
		Key:    storepb.UserSetting_MEMO_TEMPLATES,
	})
	if err != nil {
		return nil, err
	}
	if userSetting == nil {
		return nil, status.Errorf(codes.NotFound, "memo template not found")
	}

	memoTemplatesUserSetting := userSetting.GetMemoTemplates()
	memoTemplates := memoTemplatesUserSetting.GetMemoTemplates()
	newMemoTemplates := make([]*storepb.MemoTemplatesUserSetting_MemoTemplate, 0, len(memoTemplates))
	found := false
	for _, memoTemplate := range memoTemplates {
		if memoTemplate.GetId() != memoTemplateID {
			newMemoTemplates = append(newMemoTemplates, memoTemplate)
		} else {
			found = true
		}
	}
	if !found {
		return nil, status.Errorf(codes.NotFound, "memo template not found")
	}
	if memoTemplatesUserSetting.GetDefaultMemoTemplateId() == memoTemplateID {
		memoTemplatesUserSetting.DefaultMemoTemplateId = ""
	}
	memoTemplatesUserSetting.MemoTemplates = newMemoTemplates
	userSetting.Value = &storepb.UserSetting_MemoTemplates{
		MemoTemplates: memoTemplatesUserSetting,
	}
	_, err = s.Store.UpsertUserSetting(ctx, userSetting)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to upsert user setting: %v", err)
	}

	return &emptypb.Empty{}, nil
}
